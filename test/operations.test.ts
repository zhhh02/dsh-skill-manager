import assert from 'node:assert/strict'
import { mkdir, mkdtemp, readFile, readdir, rename, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { SkillManager } from '../src/host/manager.ts'
import { prepareSnapshot } from '../src/host/snapshot.ts'
import { commitSkill } from '../src/host/transaction.ts'
import { SkillsShError, type SkillsShClient } from '../src/host/skills-sh.ts'
import type { SkillSnapshot } from '../src/shared/protocol.ts'

const SOURCE = 'owner/repo/find-skills'

function snapshot(description: string, extra: Array<{ path: string; contents: string }> = []): SkillSnapshot {
  return {
    files: [
      {
        path: 'SKILL.md',
        contents: `---\nname: find-skills\ndescription: ${description}\n---\n\n# Find Skills\n`,
      },
      ...extra,
    ],
  }
}

function client(getSnapshot: () => SkillSnapshot | Promise<SkillSnapshot>): SkillsShClient {
  return {
    search: async () => ({ results: [], warnings: [] }),
    download: async () => await getSnapshot(),
  }
}

async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-ops-'))
  try {
    await run(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

async function rejectsCode(promise: Promise<unknown>, code: string): Promise<void> {
  await assert.rejects(promise, (error: unknown) => {
    assert.equal((error as { code?: string }).code, code)
    return true
  })
}

test('installs a multi-file snapshot and lists it offline', async () => {
  await withRoot(async (root) => {
    const manager = new SkillManager({
      root,
      skillsSh: client(() => snapshot('v1', [{ path: 'references/guide.md', contents: 'guide' }])),
    })
    const result = await manager.install(SOURCE)
    assert.equal(result.status, 'installed')
    if (result.status !== 'installed') return
    assert.equal(result.skill.name, 'find-skills')
    assert.equal(result.skill.modified, false)
    assert.match(result.skill.contentHash, /^[a-f0-9]{64}$/)

    assert.equal(await readFile(join(root, 'find-skills', 'references', 'guide.md'), 'utf8'), 'guide')
    const metadata = JSON.parse(await readFile(join(root, 'find-skills', '.dsh-skill-manager.json'), 'utf8')) as {
      files: Array<{ path: string }>
    }
    assert.deepEqual(metadata.files.map(file => file.path), ['SKILL.md', 'references/guide.md'])

    const list = await manager.list()
    assert.equal(list.skills.length, 1)
    assert.equal(list.skills[0]?.name, 'find-skills')
    assert.equal(list.skills[0]?.modified, false)
    assert.deepEqual(await readdir(join(root, '.manager')), [])
  })
})

test('reports same-source duplicates and refuses other collisions', async () => {
  await withRoot(async (root) => {
    const manager = new SkillManager({ root, skillsSh: client(() => snapshot('v1')) })
    assert.equal((await manager.install(SOURCE)).status, 'installed')
    assert.equal((await manager.install(SOURCE)).status, 'already-installed')

    const otherSource = new SkillManager({
      root,
      skillsSh: client(() => snapshot('v1')),
    })
    const other = await otherSource.install('other/repo/find-skills')
    assert.equal(other.status, 'conflict')
    if (other.status === 'conflict') assert.equal(other.reason, 'different-source')

    const handmade = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-handmade-'))
    try {
      await mkdir(join(handmade, 'find-skills'))
      await writeFile(join(handmade, 'find-skills', 'SKILL.md'), 'hand made')
      const result = await new SkillManager({ root: handmade, skillsSh: client(() => snapshot('v1')) }).install(SOURCE)
      assert.equal(result.status, 'conflict')
      if (result.status === 'conflict') assert.equal(result.reason, 'unmanaged')
      assert.equal(await readFile(join(handmade, 'find-skills', 'SKILL.md'), 'utf8'), 'hand made')
    } finally {
      await rm(handmade, { recursive: true, force: true })
    }
  })
})

test('protects local modifications from install, update, and uninstall', async () => {
  await withRoot(async (root) => {
    let current = snapshot('v1')
    const manager = new SkillManager({ root, skillsSh: client(() => current) })
    await manager.install(SOURCE)
    await writeFile(join(root, 'find-skills', 'SKILL.md'), '---\nname: find-skills\ndescription: edited\n---\n')

    const list = await manager.list()
    assert.equal(list.skills[0]?.modified, true)
    const install = await manager.install(SOURCE)
    assert.equal(install.status, 'conflict')
    if (install.status === 'conflict') assert.equal(install.reason, 'local-modified')
    assert.equal((await manager.checkUpdate('find-skills')).status, 'local-modified')
    assert.equal((await manager.uninstall('find-skills', true, list.skills[0]?.contentHash)).status, 'local-modified')
    assert.match(await readFile(join(root, 'find-skills', 'SKILL.md'), 'utf8'), /edited/)
  })
})

test('rejects unsafe snapshot paths before writing anything', async () => {
  await withRoot(async (root) => {
    const unsafe = [
      '../escape', '/absolute', 'C:\\escape', 'dir\\file', 'CON', 'a//b', 'a/./b', 'a/../b', 'a/b.', 'a/b ',
      '.manager/stage', '.dsh-skill-manager.json', 'a/.dsh-skill-manager.json', 'a/b:c', 'a/b?',
    ]
    for (const path of unsafe) {
      const manager = new SkillManager({
        root,
        skillsSh: client(() => ({ files: [...snapshot('v1').files, { path, contents: 'x' }] })),
      })
      await rejectsCode(manager.install(SOURCE), 'invalid-snapshot')
      assert.deepEqual(await readdir(root), [])
    }
  })
})

test('cancellation and failed commits leave the old skill untouched', async () => {
  await withRoot(async (root) => {
    let current = snapshot('v1')
    const manager = new SkillManager({ root, skillsSh: client(() => current) })
    await manager.install(SOURCE)
    const before = await readFile(join(root, 'find-skills', 'SKILL.md'), 'utf8')

    current = snapshot('v2')
    const cancelled = await manager.install(SOURCE)
    assert.equal(cancelled.status, 'confirmation-required')
    assert.equal(await readFile(join(root, 'find-skills', 'SKILL.md'), 'utf8'), before)
    assert.deepEqual(await readdir(join(root, '.manager')), [])

    const prepared = prepareSnapshot(SOURCE, snapshot('v3'))
    let calls = 0
    await assert.rejects(commitSkill(root, prepared, {
      renameImpl: async (from, to) => {
        calls += 1
        if (calls === 2) throw new Error('simulated swap failure')
        await rename(from, to)
      },
    }))
    assert.equal(await readFile(join(root, 'find-skills', 'SKILL.md'), 'utf8'), before)
    assert.deepEqual(await readdir(join(root, '.manager')), [])
  })
})

test('updates only after hash-bound confirmation and then reports up to date', async () => {
  await withRoot(async (root) => {
    let current = snapshot('v1', [{ path: 'references/one.md', contents: 'one' }])
    const manager = new SkillManager({ root, skillsSh: client(() => current) })
    await manager.install(SOURCE)

    current = snapshot('v2', [{ path: 'references/one.md', contents: 'one' }, { path: 'references/two.md', contents: 'two' }])
    const check = await manager.checkUpdate('find-skills')
    assert.equal(check.status, 'update-available')
    if (check.status !== 'update-available') return

    const pending = await manager.update('find-skills')
    assert.equal(pending.status, 'confirmation-required')
    if (pending.status !== 'confirmation-required') return

    const updated = await manager.update('find-skills', true, pending.current.contentHash, pending.incoming.contentHash)
    assert.equal(updated.status, 'updated')
    assert.equal(await readFile(join(root, 'find-skills', 'references', 'two.md'), 'utf8'), 'two')
    assert.equal((await manager.checkUpdate('find-skills')).status, 'up-to-date')
  })
})

test('uninstall requires confirmation and removes only the managed directory', async () => {
  await withRoot(async (root) => {
    const manager = new SkillManager({ root, skillsSh: client(() => snapshot('v1')) })
    await manager.install(SOURCE)
    await mkdir(join(root, 'neighbor'))
    await writeFile(join(root, 'neighbor', 'keep.txt'), 'keep')
    const outside = join(root, '..', `dsh-skill-manager-outside-${process.pid}`)
    await writeFile(outside, 'sentinel')
    try {
      const pending = await manager.uninstall('find-skills')
      assert.equal(pending.status, 'confirmation-required')
      assert.ok((await manager.list()).skills.length === 1)

      const removed = await manager.uninstall('find-skills', true, (pending as { skill: { contentHash: string } }).skill.contentHash)
      assert.equal(removed.status, 'removed')
      assert.deepEqual(await manager.list(), { skills: [], warnings: [] })
      assert.equal(await readFile(join(root, 'neighbor', 'keep.txt'), 'utf8'), 'keep')
      assert.equal(await readFile(outside, 'utf8'), 'sentinel')
    } finally {
      await rm(outside, { force: true })
    }
  })
})

test('refuses symlinked targets and leaves the link target unchanged', async (t) => {
  await withRoot(async (root) => {
    const outside = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-link-'))
    try {
      await writeFile(join(outside, 'SKILL.md'), 'outside')
      try {
        await symlink(outside, join(root, 'find-skills'), process.platform === 'win32' ? 'junction' : 'dir')
      } catch {
        t.skip('directory links are unavailable in this environment')
        return
      }
      const manager = new SkillManager({ root, skillsSh: client(() => snapshot('v1')) })
      const result = await manager.install(SOURCE)
      assert.equal(result.status, 'conflict')
      assert.equal(await readFile(join(outside, 'SKILL.md'), 'utf8'), 'outside')
    } finally {
      await rm(outside, { recursive: true, force: true })
    }
  })
})

test('concurrent installs leave one consistent managed copy', async () => {
  await withRoot(async (root) => {
    const manager = new SkillManager({ root, skillsSh: client(() => snapshot('v1')) })
    const results = await Promise.all([manager.install(SOURCE), manager.install(SOURCE)])
    assert.deepEqual(results.map(result => result.status).sort(), ['already-installed', 'installed'])
    const list = await manager.list()
    assert.equal(list.skills.length, 1)
    assert.equal(list.skills[0]?.modified, false)
  })
})

test('download failures never create a target directory', async () => {
  await withRoot(async (root) => {
    const manager = new SkillManager({
      root,
      skillsSh: {
        search: async () => ({ results: [], warnings: [] }),
        download: async () => { throw new SkillsShError('upstream', 'offline') },
      },
    })
    await rejectsCode(manager.install(SOURCE), 'upstream')
    assert.deepEqual(await readdir(root), [])
  })
})

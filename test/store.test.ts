import assert from 'node:assert/strict'
import { mkdir, mkdtemp, rm, symlink, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { readManagedSkills, resolveSkillRoot } from '../src/host/store.ts'

const HASH = 'a'.repeat(64)

function record(name: string, overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    schemaVersion: 1,
    sourceId: `owner/repo/${name}`,
    source: 'owner/repo',
    name,
    description: 'A test skill',
    installs: 123,
    pageUrl: `https://www.skills.sh/owner/repo/${name}`,
    installedAt: '2026-12-13T00:00:00.000Z',
    contentHash: HASH,
    files: [],
    ...overrides,
  }
}

async function withRoot(run: (root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-store-'))
  try {
    await run(root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

async function writeSkill(root: string, name: string, metadata: Record<string, unknown>): Promise<string> {
  const directory = join(root, name)
  await mkdir(directory, { recursive: true })
  await writeFile(join(directory, 'SKILL.md'), '---\nname: ' + name + '\ndescription: A test skill\n---\n\nBody\n')
  await writeFile(join(directory, '.dsh-skill-manager.json'), JSON.stringify(metadata))
  return directory
}

test('lists a valid managed skill without network access', async () => {
  await withRoot(async (root) => {
    await writeSkill(root, 'find-skills', record('find-skills'))
    const result = await readManagedSkills(root)
    assert.deepEqual(result.warnings, [])
    assert.equal(result.skills.length, 1)
    assert.equal(result.skills[0]?.name, 'find-skills')
    assert.equal(result.skills[0]?.sourceId, 'owner/repo/find-skills')
    assert.equal(result.skills[0]?.installs, 123)
  })
})

test('ignores unmanaged directories, flat files, and the manager directory', async () => {
  await withRoot(async (root) => {
    await mkdir(join(root, 'hand-made'))
    await writeFile(join(root, 'hand-made', 'SKILL.md'), '---\nname: hand-made\ndescription: x\n---\n')
    await writeFile(join(root, 'flat-skill.md'), '---\nname: flat-skill\ndescription: x\n---\n')
    await mkdir(join(root, '.manager', 'stage'), { recursive: true })
    await writeFile(join(root, '.manager', 'stage', 'SKILL.md'), '---\nname: stage\ndescription: x\n---\n')
    const result = await readManagedSkills(root)
    assert.deepEqual(result.skills, [])
    assert.deepEqual(result.warnings, [])
  })
})

test('reports malformed records and missing SKILL.md instead of trusting them', async () => {
  await withRoot(async (root) => {
    await writeSkill(root, 'bad-json', record('bad-json'))
    await writeFile(join(root, 'bad-json', '.dsh-skill-manager.json'), '{not json')
    await writeSkill(root, 'wrong-name', record('other-name'))
    await writeSkill(root, 'missing-body', record('missing-body'))
    await rm(join(root, 'missing-body', 'SKILL.md'))

    const result = await readManagedSkills(root)
    assert.deepEqual(result.skills, [])
    assert.equal(result.warnings.length, 3)
    assert.match(result.warnings.join('\n'), /bad-json: its manager record is not valid JSON/)
    assert.match(result.warnings.join('\n'), /wrong-name: its manager record is invalid/)
    assert.match(result.warnings.join('\n'), /missing-body: its SKILL\.md is missing/)
  })
})

test('rejects untrusted source ids, mismatched sources, and foreign page links', async () => {
  await withRoot(async (root) => {
    await writeSkill(root, 'bad-url', record('bad-url', { pageUrl: 'javascript:alert(1)' }))
    await writeSkill(root, 'bad-host', record('bad-host', { pageUrl: 'https://example.com/owner/repo/bad-host' }))
    await writeSkill(root, 'bad-source', record('bad-source', { source: 'other/repo' }))
    await writeSkill(root, 'bad-id', record('bad-id', { sourceId: '../repo/bad-id' }))

    const result = await readManagedSkills(root)
    assert.deepEqual(result.skills, [])
    assert.equal(result.warnings.length, 4)
    assert.match(result.warnings.join('\n'), /bad-url: its manager record is invalid/)
    assert.match(result.warnings.join('\n'), /bad-host: its manager record is invalid/)
    assert.match(result.warnings.join('\n'), /bad-source: its manager record is invalid/)
    assert.match(result.warnings.join('\n'), /bad-id: its manager record is invalid/)
  })
})

test('returns an empty list when the skill root does not exist', async () => {
  await withRoot(async (root) => {
    const result = await readManagedSkills(join(root, 'absent'))
    assert.deepEqual(result, { skills: [], warnings: [] })
  })
})

test('skips directory links rather than following them', async (t) => {
  await withRoot(async (root) => {
    const outside = join(root, '..', 'dsh-skill-manager-outside-' + process.pid)
    await mkdir(outside, { recursive: true })
    try {
      await writeSkill(outside, 'linked-skill', record('linked-skill'))
      try {
        await symlink(outside, join(root, 'linked-skill'), process.platform === 'win32' ? 'junction' : 'dir')
      } catch {
        t.skip('directory links are unavailable in this environment')
        return
      }
      const result = await readManagedSkills(root)
      assert.deepEqual(result.skills, [])
      assert.match(result.warnings.join('\n'), /linked-skill: skipped a symbolic link/)
    } finally {
      await rm(outside, { recursive: true, force: true })
    }
  })
})

test('resolves the skill root from DSH_HOME', () => {
  assert.equal(resolveSkillRoot({ DSH_HOME: 'C:\\dsh-home' }), 'C:\\dsh-home\\skills')
})
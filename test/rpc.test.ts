import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { SkillManager } from '../src/host/manager.ts'
import { SkillsShError, type SkillsShClient } from '../src/host/skills-sh.ts'
import type { SearchPayload } from '../src/shared/protocol.ts'
import { createRpcRoute } from '../src/host/rpc.ts'

async function withRoute(
  run: (route: (request: Request) => Promise<Response>, root: string) => Promise<void>,
  skillsSh?: SkillsShClient,
): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-rpc-'))
  try {
    const manager = new SkillManager({ root, ...(skillsSh === undefined ? {} : { skillsSh }) })
    await run(createRpcRoute(manager), root)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
}

function post(body: string, contentType = 'application/json'): Request {
  return new Request('http://localhost/api/skill-manager/rpc', {
    method: 'POST',
    headers: { 'content-type': contentType },
    body,
  })
}

test('lists managed skills over the authenticated JSON route', async () => {
  await withRoute(async (route) => {
    const response = await route(post(JSON.stringify({ action: 'list' })))
    assert.equal(response.status, 200)
    assert.equal(response.headers.get('content-type'), 'application/json; charset=utf-8')
    assert.equal(response.headers.get('cache-control'), 'no-store')
    assert.deepEqual(await response.json(), { ok: true, data: { skills: [], warnings: [] } })
  })
})

test('rejects the wrong media type', async () => {
  await withRoute(async (route) => {
    const response = await route(post('{}', 'text/plain'))
    assert.equal(response.status, 415)
  })
})

test('rejects malformed JSON and unknown actions', async () => {
  await withRoute(async (route) => {
    const malformed = await route(post('{'))
    assert.equal(malformed.status, 400)
    assert.equal((await malformed.json() as { error: { code: string } }).error.code, 'invalid-json')

    const unknown = await route(post(JSON.stringify({ action: 'delete-everything' })))
    assert.equal(unknown.status, 400)
    assert.equal((await unknown.json() as { error: { code: string } }).error.code, 'unknown-action')
  })
})

test('rejects an oversized body before dispatch', async () => {
  await withRoute(async (route) => {
    const response = await route(post(JSON.stringify({ action: 'list', padding: 'x'.repeat(70 * 1024) })))
    assert.equal(response.status, 413)
  })
})

test('searches Skills.sh through the authenticated JSON route', async () => {
  const queries: string[] = []
  const payload: SearchPayload = {
    results: [{
      sourceId: 'vercel-labs/skills/find-skills',
      name: 'find-skills',
      description: 'Find installable skills.',
      sourceRepo: 'vercel-labs/skills',
      installs: 4790397,
      pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
    }],
    warnings: [],
  }
  const fake: SkillsShClient = {
    search: async (query) => {
      queries.push(query)
      return payload
    },
  }
  await withRoute(async (route) => {
    const response = await route(post(JSON.stringify({ action: 'search', query: '  find-skills  ' })))
    assert.equal(response.status, 200)
    assert.deepEqual(await response.json(), { ok: true, data: payload })
    assert.deepEqual(queries, ['find-skills'])
  }, fake)
})

test('rejects missing, empty, non-string, and oversized search queries', async () => {
  await withRoute(async (route) => {
    for (const payload of [
      { action: 'search' },
      { action: 'search', query: '   ' },
      { action: 'search', query: 123 },
      { action: 'search', query: 'x'.repeat(101) },
    ]) {
      const response = await route(post(JSON.stringify(payload)))
      assert.equal(response.status, 400)
      assert.equal((await response.json() as { error: { code: string } }).error.code, 'invalid-query')
    }
  })
})

test('maps Skills.sh timeouts to 504', async () => {
  const fake: SkillsShClient = {
    search: async () => {
      throw new SkillsShError('timeout', 'upstream timed out')
    },
  }
  await withRoute(async (route) => {
    const response = await route(post(JSON.stringify({ action: 'search', query: 'find-skills' })))
    assert.equal(response.status, 504)
    assert.equal((await response.json() as { error: { code: string } }).error.code, 'upstream-timeout')
  }, fake)
})

test('maps other Skills.sh failures to 502 without leaking details', async () => {
  const fake: SkillsShClient = {
    search: async () => {
      throw new SkillsShError('invalid-response', 'internal upstream detail')
    },
  }
  await withRoute(async (route) => {
    const response = await route(post(JSON.stringify({ action: 'search', query: 'find-skills' })))
    assert.equal(response.status, 502)
    const body = await response.json() as { error: { code: string; message: string } }
    assert.equal(body.error.code, 'upstream-error')
    assert.equal(body.error.message.includes('internal upstream detail'), false)
  }, fake)
})

test('installs and uninstalls through the authenticated JSON route', async () => {
  const fake: SkillsShClient = {
    search: async () => ({ results: [], warnings: [] }),
    download: async () => ({
      files: [{
        path: 'SKILL.md',
        contents: '---\nname: find-skills\ndescription: Route test\n---\n\n# Find\n',
      }],
    }),
  }
  await withRoute(async (route, root) => {
    const installed = await route(post(JSON.stringify({ action: 'install', sourceId: 'owner/repo/find-skills' })))
    assert.equal(installed.status, 200)
    const installedBody = await installed.json() as { ok: boolean; data: { status: string; skill: { name: string } } }
    assert.equal(installedBody.data.status, 'installed')
    assert.equal(installedBody.data.skill.name, 'find-skills')
    assert.equal((await route(post(JSON.stringify({ action: 'list' })))).status, 200)
    assert.ok(root.length > 0)

    const pending = await route(post(JSON.stringify({ action: 'uninstall', name: 'find-skills' })))
    const pendingBody = await pending.json() as { data: { status: string; skill: { contentHash: string } } }
    assert.equal(pendingBody.data.status, 'confirmation-required')
    const removed = await route(post(JSON.stringify({
      action: 'uninstall',
      name: 'find-skills',
      confirm: true,
      expectedCurrentHash: pendingBody.data.skill.contentHash,
    })))
    const removedBody = await removed.json() as { data: { status: string } }
    assert.equal(removedBody.data.status, 'removed')
  }, fake)
})

test('returns a generic failure when the Host cannot read the root', async () => {
  const root = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-rpc-file-'))
  const file = join(root, 'not-a-directory')
  await writeFile(file, 'x')
  try {
    const manager = new SkillManager({ root: file })
    const route = createRpcRoute(manager)
    const response = await route(post(JSON.stringify({ action: 'list' })))
    assert.equal(response.status, 500)
    const body = await response.json() as { ok: boolean; error: { code: string; message: string } }
    assert.equal(body.ok, false)
    assert.equal(body.error.code, 'internal')
    assert.equal(body.error.message.includes(file), false)
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})

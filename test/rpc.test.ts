import assert from 'node:assert/strict'
import { mkdtemp, rm, writeFile } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { test } from 'node:test'

import { SkillManager } from '../src/host/manager.ts'
import { createRpcRoute } from '../src/host/rpc.ts'

async function withRoute(run: (route: (request: Request) => Promise<Response>, root: string) => Promise<void>): Promise<void> {
  const root = await mkdtemp(join(tmpdir(), 'dsh-skill-manager-rpc-'))
  try {
    const manager = new SkillManager({ root })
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

    const unknown = await route(post(JSON.stringify({ action: 'install' })))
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
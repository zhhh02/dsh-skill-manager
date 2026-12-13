import assert from 'node:assert/strict'
import { test } from 'node:test'

import { createSkillsShClient, SkillsShError } from '../src/host/skills-sh.ts'

type FetchLike = (input: string | URL | Request, init?: RequestInit) => Promise<Response>

function json(body: unknown, init: ResponseInit = {}): Response {
  return new Response(JSON.stringify(body), {
    status: 200,
    headers: { 'content-type': 'application/json' },
    ...init,
  })
}

function searchBody(skills: unknown[]): unknown {
  return { query: 'find-skills', skills }
}

function skill(overrides: Record<string, unknown> = {}): Record<string, unknown> {
  return {
    id: 'vercel-labs/skills/find-skills',
    source: 'vercel-labs/skills',
    skillId: 'find-skills',
    name: 'find-skills',
    installs: 4790397,
    ...overrides,
  }
}

function snapshot(description: string): unknown {
  return {
    files: [
      {
        path: 'SKILL.md',
        contents: `---\nname: find-skills\ndescription: ${description}\n---\n\n# Find Skills\n`,
      },
    ],
  }
}

async function expectCode(promise: Promise<unknown>, code: string): Promise<void> {
  await assert.rejects(promise, (error: unknown) => {
    assert.ok(error instanceof SkillsShError)
    assert.equal(error.code, code)
    return true
  })
}

test('searches Skills.sh and loads descriptions from the snapshot', async () => {
  const calls: Array<{ url: string; init: RequestInit | undefined }> = []
  const fakeFetch: FetchLike = async (input, init) => {
    const url = String(input)
    calls.push({ url, init })
    if (url.includes('/api/search')) return json(searchBody([skill()]))
    if (url.includes('/api/download/vercel-labs/skills/find-skills')) {
      return json(snapshot('Helps users discover and install agent skills.'))
    }
    return new Response('unexpected', { status: 404 })
  }

  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  const result = await client.search('find-skills')

  assert.deepEqual(result.warnings, [])
  assert.equal(result.results.length, 1)
  assert.deepEqual(result.results[0], {
    sourceId: 'vercel-labs/skills/find-skills',
    name: 'find-skills',
    description: 'Helps users discover and install agent skills.',
    sourceRepo: 'vercel-labs/skills',
    installs: 4790397,
    pageUrl: 'https://www.skills.sh/vercel-labs/skills/find-skills',
  })
  assert.equal(calls.length, 2)
  const searchUrl = new URL(calls[0]!.url)
  assert.equal(searchUrl.origin, 'https://www.skills.sh')
  assert.equal(searchUrl.pathname, '/api/search')
  assert.equal(searchUrl.searchParams.get('q'), 'find-skills')
  assert.equal(searchUrl.searchParams.get('limit'), '12')
  assert.equal(calls[0]!.init?.redirect, 'error')
  assert.equal(calls[1]!.init?.redirect, 'error')
})

test('uses an inline search description without downloading a snapshot', async () => {
  let calls = 0
  const fakeFetch: FetchLike = async (input) => {
    calls += 1
    if (String(input).includes('/api/search')) {
      return json(searchBody([skill({ description: 'Inline description.' })]))
    }
    throw new Error('snapshot should not be fetched')
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  const result = await client.search('find-skills')
  assert.equal(calls, 1)
  assert.equal(result.results[0]?.description, 'Inline description.')
  assert.deepEqual(result.warnings, [])
})

test('returns an empty result without downloading snapshots', async () => {
  let calls = 0
  const fakeFetch: FetchLike = async () => {
    calls += 1
    return json(searchBody([]))
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  const result = await client.search('no-such-skill')
  assert.deepEqual(result, { results: [], warnings: [] })
  assert.equal(calls, 1)
})

test('skips malformed items while keeping valid results', async () => {
  const fakeFetch: FetchLike = async (input) => {
    const url = String(input)
    if (url.includes('/api/search')) {
      return json(searchBody([
        skill(),
        skill({ id: '../repo/evil' }),
        skill({ id: 'owner/repo/bad-installs', installs: -1 }),
        skill({ id: 'owner/repo/no-name', name: '' }),
        skill({ id: 'skills.volces.com/find-skills', source: 'skills.volces.com', skillId: 'find-skills' }),
      ]))
    }
    return json(snapshot('A valid description.'))
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  const result = await client.search('find-skills')
  assert.equal(result.results.length, 1)
  assert.equal(result.results[0]?.name, 'find-skills')
  assert.equal(result.warnings.length, 4)
  assert.match(result.warnings.join('\n'), /skills\.volces\.com\/find-skills: not hosted on Skills\.sh/)
})

test('keeps search results when a description snapshot fails', async () => {
  const fakeFetch: FetchLike = async (input) => {
    const url = String(input)
    if (url.includes('/api/search')) {
      return json(searchBody([
        skill(),
        skill({ id: 'anthropics/skills/pdf', source: 'anthropics/skills', skillId: 'pdf', name: 'pdf' }),
      ]))
    }
    if (url.includes('vercel-labs')) return new Response('upstream down', { status: 502 })
    return json(snapshot('Works with PDF files.'))
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  const result = await client.search('find-skills')
  assert.equal(result.results.length, 2)
  assert.equal(result.results[0]?.description, null)
  assert.equal(result.results[1]?.description, 'Works with PDF files.')
  assert.equal(result.warnings.length, 1)
})

test('keeps search results when a snapshot is malformed', async () => {
  const fakeFetch: FetchLike = async (input) => {
    const url = String(input)
    if (url.includes('/api/search')) return json(searchBody([skill()]))
    return json({ files: [{ path: 'README.md', contents: 'not a skill file' }] })
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  const result = await client.search('find-skills')
  assert.equal(result.results.length, 1)
  assert.equal(result.results[0]?.description, null)
  assert.equal(result.warnings.length, 1)
})

test('rejects malformed top-level search responses', async () => {
  for (const body of [null, {}, { skills: 'nope' }]) {
    const fakeFetch: FetchLike = async () => json(body)
    const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
    await expectCode(client.search('find-skills'), 'invalid-response')
  }
})

test('maps upstream timeouts to a stable error code', async () => {
  const fakeFetch: FetchLike = async () => {
    throw Object.assign(new Error('timed out'), { name: 'TimeoutError' })
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  await expectCode(client.search('find-skills'), 'timeout')
})

test('rejects a response served from a foreign origin', async () => {
  const fakeFetch: FetchLike = async () => {
    const response = json(searchBody([]))
    Object.defineProperty(response, 'url', { value: 'https://example.com/api/search' })
    return response
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  await expectCode(client.search('find-skills'), 'upstream')
})

test('enforces the search response size limit', async () => {
  const fakeFetch: FetchLike = async () => json(searchBody([skill()]))
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch, maxSearchBytes: 16 })
  await expectCode(client.search('find-skills'), 'too-large')
})

test('encodes the query and keeps the fixed origin', async () => {
  let requested = ''
  const fakeFetch: FetchLike = async (input) => {
    requested = String(input)
    return json(searchBody([]))
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  await client.search('react testing & more')
  const url = new URL(requested)
  assert.equal(url.origin, 'https://www.skills.sh')
  assert.equal(url.searchParams.get('q'), 'react testing & more')
})

test('reads block-style YAML descriptions', async () => {
  const fakeFetch: FetchLike = async (input) => {
    const url = String(input)
    if (url.includes('/api/search')) return json(searchBody([skill()]))
    return json({
      files: [{
        path: 'SKILL.md',
        contents: '---\nname: find-skills\ndescription: >\n  A block description\n  across two lines.\n---\n',
      }],
    })
  }
  const client = createSkillsShClient({ fetch: fakeFetch as typeof fetch })
  const result = await client.search('find-skills')
  assert.equal(result.results[0]?.description, 'A block description across two lines.')
})
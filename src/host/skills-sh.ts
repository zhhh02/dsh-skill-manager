/** Fixed-origin Skills.sh search and description loading. */

import { parse as parseYaml } from 'yaml'

import { isNonEmptyString, isNullableInstalls, isRecord } from '../shared/guards.ts'
import {
  SEARCH_RESULT_LIMIT,
  SKILLS_SH_ORIGIN,
  isSourceId,
  skillPageUrl,
  type SearchPayload,
  type SearchResult,
  type SkillSnapshot,
} from '../shared/protocol.ts'
import { readTextLimited } from './read-limited.ts'

const DEFAULT_SEARCH_TIMEOUT_MS = 10_000
const DEFAULT_SNAPSHOT_TIMEOUT_MS = 15_000
const DEFAULT_MAX_SEARCH_BYTES = 2 * 1024 * 1024
const DEFAULT_MAX_SNAPSHOT_BYTES = 8 * 1024 * 1024
const DEFAULT_DESCRIPTION_CONCURRENCY = 4
const MAX_SNAPSHOT_FILES = 200
const MAX_DESCRIPTION_LENGTH = 4096

export type SkillsShErrorCode = 'timeout' | 'upstream' | 'invalid-response' | 'too-large' | 'not-found'

/** Stable failure categories the RPC layer maps to HTTP responses. */
export class SkillsShError extends Error {
  readonly code: SkillsShErrorCode

  constructor(code: SkillsShErrorCode, message: string) {
    super(message)
    this.name = 'SkillsShError'
    this.code = code
  }
}

/** The search surface injected into the Host manager. */
export interface SkillsShClient {
  search(query: string): Promise<SearchPayload>
  /** Fetch the raw multi-file snapshot for a validated source id. */
  download?(sourceId: string): Promise<SkillSnapshot>
}

/** Construction options; tests inject a fake fetch and small limits. */
export interface SkillsShClientOptions {
  readonly fetch?: typeof fetch
  readonly searchTimeoutMs?: number
  readonly snapshotTimeoutMs?: number
  readonly maxSearchBytes?: number
  readonly maxSnapshotBytes?: number
  readonly descriptionConcurrency?: number
}

interface SearchItem {
  readonly sourceId: string
  readonly name: string
  readonly sourceRepo: string
  readonly description: string | null
  readonly installs: number | null
  readonly pageUrl: string
}

interface DescribedItem extends SearchItem {
  readonly description: string | null
  readonly warning: string | null
}

function isAbortLike(error: unknown): boolean {
  return error instanceof Error && (error.name === 'TimeoutError' || error.name === 'AbortError')
}

function upstreamError(error: unknown): SkillsShError {
  if (error instanceof SkillsShError) return error
  if (isAbortLike(error)) return new SkillsShError('timeout', 'Skills.sh did not respond in time')
  return new SkillsShError('upstream', 'Skills.sh request failed')
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text)
  } catch {
    throw new SkillsShError('invalid-response', 'Skills.sh returned invalid JSON')
  }
}

function parseSearchItem(value: unknown): SearchItem | undefined {
  if (!isRecord(value)) return undefined
  if (!isSourceId(value.id)) return undefined
  const segments = value.id.split('/')
  const sourceRepo = segments.slice(0, 2).join('/')
  if (value.source !== sourceRepo) return undefined
  if (value.skillId !== segments[2]) return undefined
  if (!isNonEmptyString(value.name, 200)) return undefined
  if (!isNullableInstalls(value.installs)) return undefined
  const description = isNonEmptyString(value.description, MAX_DESCRIPTION_LENGTH)
    ? value.description.trim()
    : null
  return {
    sourceId: value.id,
    name: value.name,
    sourceRepo,
    description,
    installs: value.installs,
    pageUrl: skillPageUrl(value.id),
  }
}

function descriptionFromSkillMarkdown(contents: string): string {
  const match = /^---\r?\n([\s\S]*?)\r?\n---(?:\r?\n|$)/.exec(contents)
  if (match === null) throw new SkillsShError('invalid-response', 'SKILL.md has no frontmatter')
  let frontmatter: unknown
  try {
    frontmatter = parseYaml(match[1] ?? '')
  } catch {
    throw new SkillsShError('invalid-response', 'SKILL.md frontmatter is invalid')
  }
  if (!isRecord(frontmatter) || typeof frontmatter.description !== 'string') {
    throw new SkillsShError('invalid-response', 'SKILL.md has no description')
  }
  const description = frontmatter.description.trim()
  if (description.length === 0) throw new SkillsShError('invalid-response', 'SKILL.md description is empty')
  return description.slice(0, MAX_DESCRIPTION_LENGTH)
}

async function mapWithConcurrency<T, R>(
  items: readonly T[],
  limit: number,
  run: (item: T) => Promise<R>,
): Promise<R[]> {
  const results = new Array<R>(items.length)
  let next = 0
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    for (;;) {
      const index = next
      next += 1
      if (index >= items.length) return
      results[index] = await run(items[index] as T)
    }
  })
  await Promise.all(workers)
  return results
}

/** Create the fixed-origin Skills.sh client. */
export function createSkillsShClient(options: SkillsShClientOptions = {}): SkillsShClient {
  const fetcher = options.fetch ?? fetch
  const searchTimeoutMs = options.searchTimeoutMs ?? DEFAULT_SEARCH_TIMEOUT_MS
  const snapshotTimeoutMs = options.snapshotTimeoutMs ?? DEFAULT_SNAPSHOT_TIMEOUT_MS
  const maxSearchBytes = options.maxSearchBytes ?? DEFAULT_MAX_SEARCH_BYTES
  const maxSnapshotBytes = options.maxSnapshotBytes ?? DEFAULT_MAX_SNAPSHOT_BYTES
  const descriptionConcurrency = options.descriptionConcurrency ?? DEFAULT_DESCRIPTION_CONCURRENCY

  async function requestText(url: URL, timeoutMs: number, maxBytes: number): Promise<string> {
    let response: Response
    try {
      response = await fetcher(url, {
        redirect: 'error',
        headers: { accept: 'application/json' },
        signal: AbortSignal.timeout(timeoutMs),
      })
    } catch (error) {
      throw upstreamError(error)
    }
    if (response.status === 404) throw new SkillsShError('not-found', 'Skills.sh has no snapshot for this skill')
    if (!response.ok) throw new SkillsShError('upstream', `Skills.sh answered HTTP ${response.status}`)
    if (response.url !== '' && new URL(response.url).origin !== SKILLS_SH_ORIGIN) {
      throw new SkillsShError('upstream', 'Skills.sh answered from a foreign origin')
    }
    let text: string | undefined
    try {
      text = await readTextLimited(response.body, maxBytes)
    } catch (error) {
      throw upstreamError(error)
    }
    if (text === undefined) throw new SkillsShError('too-large', 'Skills.sh response is too large')
    return text
  }

  const snapshots = new Map<string, Promise<SkillSnapshot>>()

  function fetchSnapshot(sourceId: string): Promise<SkillSnapshot> {
    const pending = snapshots.get(sourceId)
    if (pending !== undefined) return pending
    const request = (async (): Promise<SkillSnapshot> => {
      if (!isSourceId(sourceId)) throw new SkillsShError('invalid-response', 'invalid source id')
      const encoded = sourceId.split('/').map(segment => encodeURIComponent(segment)).join('/')
      const text = await requestText(
        new URL(`/api/download/${encoded}`, SKILLS_SH_ORIGIN),
        snapshotTimeoutMs,
        maxSnapshotBytes,
      )
      const parsed = parseJson(text)
      if (!isRecord(parsed) || !Array.isArray(parsed.files) || parsed.files.length > MAX_SNAPSHOT_FILES) {
        throw new SkillsShError('invalid-response', 'Skills.sh snapshot is malformed')
      }
      const files: Array<{ path: string; contents: string }> = []
      for (const file of parsed.files) {
        if (!isRecord(file) || typeof file.path !== 'string' || typeof file.contents !== 'string') {
          throw new SkillsShError('invalid-response', 'Skills.sh snapshot is malformed')
        }
        files.push({ path: file.path, contents: file.contents })
      }
      return { files }
    })()
    snapshots.set(sourceId, request)
    void request.finally(() => {
      if (snapshots.get(sourceId) === request) snapshots.delete(sourceId)
    }).catch(() => undefined)
    return request
  }

  async function loadDescription(sourceId: string): Promise<string> {
    const snapshot = await fetchSnapshot(sourceId)
    const skillFile = snapshot.files.find(file => file.path === 'SKILL.md')
    if (skillFile === undefined) {
      throw new SkillsShError('invalid-response', 'Skills.sh snapshot has no SKILL.md')
    }
    return descriptionFromSkillMarkdown(skillFile.contents)
  }

  return {
    download: fetchSnapshot,
    async search(query: string): Promise<SearchPayload> {
      const url = new URL('/api/search', SKILLS_SH_ORIGIN)
      url.searchParams.set('q', query.trim())
      url.searchParams.set('limit', String(SEARCH_RESULT_LIMIT))
      const parsed = parseJson(await requestText(url, searchTimeoutMs, maxSearchBytes))
      if (!isRecord(parsed) || !Array.isArray(parsed.skills)) {
        throw new SkillsShError('invalid-response', 'Skills.sh search response is malformed')
      }

      const warnings: string[] = []
      const items: SearchItem[] = []
      for (const raw of parsed.skills.slice(0, SEARCH_RESULT_LIMIT)) {
        const item = parseSearchItem(raw)
        if (item !== undefined) {
          items.push(item)
          continue
        }
        const sourceId = isRecord(raw) && typeof raw.id === 'string' ? raw.id : null
        warnings.push(
          sourceId !== null && sourceId.split('/').length === 2
            ? `${sourceId}: not hosted on Skills.sh`
            : 'Skills.sh returned an invalid search result',
        )
      }

      const described = await mapWithConcurrency(items, descriptionConcurrency, async (item): Promise<DescribedItem> => {
        if (item.description !== null) return { ...item, warning: null }
        try {
          return { ...item, description: await loadDescription(item.sourceId), warning: null }
        } catch {
          return { ...item, description: null, warning: `${item.sourceId}: description unavailable` }
        }
      })

      const results: SearchResult[] = []
      for (const item of described) {
        if (item.warning !== null) warnings.push(item.warning)
        results.push({
          sourceId: item.sourceId,
          name: item.name,
          description: item.description,
          sourceRepo: item.sourceRepo,
          installs: item.installs,
          pageUrl: item.pageUrl,
        })
      }
      return { results, warnings }
    },
  }
}
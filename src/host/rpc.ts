/** Authenticated JSON RPC surface for the settings page. */

import {
  MAX_RPC_BODY_BYTES,
  MAX_SEARCH_QUERY_LENGTH,
  type ListPayload,
  type RpcResponse,
  type SearchPayload,
} from '../shared/protocol.ts'
import { readTextLimited } from './read-limited.ts'
import { SkillsShError } from './skills-sh.ts'
import type { SkillManager } from './manager.ts'
import type { HostLogger } from './types.ts'

const JSON_HEADERS = {
  'content-type': 'application/json; charset=utf-8',
  'cache-control': 'no-store',
  'x-content-type-options': 'nosniff',
} as const

function jsonResponse<T>(status: number, body: RpcResponse<T>): Response {
  return new Response(JSON.stringify(body), { status, headers: JSON_HEADERS })
}

function failure(status: number, code: string, message: string): Response {
  return jsonResponse(status, { ok: false, error: { code, message } })
}

function isJsonMediaType(value: string | null): boolean {
  if (value === null) return false
  return value.split(';', 1)[0]?.trim().toLowerCase() === 'application/json'
}

async function readBodyLimited(request: Request, maxBytes: number): Promise<string | undefined> {
  const declared = request.headers.get('content-length')
  if (declared !== null) {
    const length = Number(declared)
    if (!Number.isSafeInteger(length) || length < 0 || length > maxBytes) return undefined
  }
  return readTextLimited(request.body, maxBytes)
}

/**
 * Build the exact Fetch route. Connection admits only the owner principal and
 * has already applied Host/Origin checks before this handler runs.
 */
export function createRpcRoute(
  manager: SkillManager,
  logger?: HostLogger,
): (request: Request) => Promise<Response> {
  return async (request: Request): Promise<Response> => {
    if (request.method !== 'POST') return failure(405, 'method-not-allowed', 'use POST')
    if (!isJsonMediaType(request.headers.get('content-type'))) {
      return failure(415, 'unsupported-media-type', 'content type must be application/json')
    }

    const body = await readBodyLimited(request, MAX_RPC_BODY_BYTES)
    if (body === undefined) return failure(413, 'payload-too-large', 'request body is too large')

    let payload: unknown
    try {
      payload = JSON.parse(body)
    } catch {
      return failure(400, 'invalid-json', 'request body must be valid JSON')
    }
    if (typeof payload !== 'object' || payload === null || Array.isArray(payload)) {
      return failure(400, 'invalid-request', 'request body must be a JSON object')
    }

    const action = Reflect.get(payload, 'action')
    if (action === 'list') {
      try {
        const data: ListPayload = await manager.list()
        return jsonResponse(200, { ok: true, data })
      } catch (error) {
        logger?.error('skill-manager: list failed', error)
        return failure(500, 'internal', 'the Host could not read the managed skill list')
      }
    }

    if (action === 'search') {
      const query = Reflect.get(payload, 'query')
      if (typeof query !== 'string') {
        return failure(400, 'invalid-query', 'query must be a string')
      }
      const trimmed = query.trim()
      if (trimmed.length === 0 || trimmed.length > MAX_SEARCH_QUERY_LENGTH) {
        return failure(400, 'invalid-query', `query must be 1-${MAX_SEARCH_QUERY_LENGTH} characters`)
      }
      try {
        const data: SearchPayload = await manager.search(trimmed)
        return jsonResponse(200, { ok: true, data })
      } catch (error) {
        if (error instanceof SkillsShError && error.code === 'timeout') {
          return failure(504, 'upstream-timeout', 'Skills.sh did not respond in time')
        }
        if (error instanceof SkillsShError && error.code === 'too-large') {
          return failure(502, 'upstream-too-large', 'Skills.sh returned too much data')
        }
        logger?.error('skill-manager: search failed', error)
        return failure(502, 'upstream-error', 'Skills.sh search failed')
      }
    }

    return failure(400, 'unknown-action', 'unsupported action')
  }
}
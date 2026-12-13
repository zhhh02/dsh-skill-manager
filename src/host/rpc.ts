/** Authenticated JSON RPC surface for the settings page. */

import {
  MAX_RPC_BODY_BYTES,
  MAX_SEARCH_QUERY_LENGTH,
  isSha256,
  isSkillName,
  isSourceId,
  type InstallResult,
  type ListPayload,
  type RpcResponse,
  type SearchPayload,
  type UninstallResult,
  type UpdateCheckResult,
  type UpdateResult,
} from '../shared/protocol.ts'
import { readTextLimited } from './read-limited.ts'
import { SkillsShError } from './skills-sh.ts'
import { SkillOperationError } from './errors.ts'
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

function optionalBoolean(value: unknown): boolean | undefined | null {
  if (value === undefined) return undefined
  if (typeof value === 'boolean') return value
  return null
}

function optionalHash(value: unknown): string | undefined | null {
  if (value === undefined) return undefined
  if (isSha256(value)) return value
  return null
}

async function operation<T>(run: () => Promise<T>): Promise<Response> {
  try {
    return jsonResponse(200, { ok: true, data: await run() })
  } catch (error) {
    if (error instanceof SkillOperationError) {
      return failure(error.status, error.code, error.message)
    }
    if (error instanceof SkillsShError) {
      if (error.code === 'timeout') return failure(504, 'upstream-timeout', 'Skills.sh did not respond in time')
      if (error.code === 'too-large') return failure(502, 'upstream-too-large', 'Skills.sh returned too much data')
      if (error.code === 'not-found') return failure(502, 'source-unavailable', 'Skills.sh has no snapshot for this skill')
      return failure(502, 'upstream-error', 'Skills.sh request failed')
    }
    return failure(500, 'internal', 'the Host could not complete the operation')
  }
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

    if (action === 'install') {
      const sourceId = Reflect.get(payload, 'sourceId')
      if (!isSourceId(sourceId)) return failure(400, 'invalid-source', 'sourceId must be owner/repo/skill')
      const confirm = optionalBoolean(Reflect.get(payload, 'confirm'))
      const expectedCurrentHash = optionalHash(Reflect.get(payload, 'expectedCurrentHash'))
      const expectedIncomingHash = optionalHash(Reflect.get(payload, 'expectedIncomingHash'))
      if (confirm === null || expectedCurrentHash === null || expectedIncomingHash === null) {
        return failure(400, 'invalid-request', 'confirmation fields are malformed')
      }
      return operation<InstallResult>(() => manager.install(sourceId, confirm, expectedCurrentHash, expectedIncomingHash))
    }

    if (action === 'update-check') {
      const name = Reflect.get(payload, 'name')
      if (!isSkillName(name)) return failure(400, 'invalid-name', 'invalid skill name')
      return operation<UpdateCheckResult>(() => manager.checkUpdate(name))
    }

    if (action === 'update') {
      const name = Reflect.get(payload, 'name')
      if (!isSkillName(name)) return failure(400, 'invalid-name', 'invalid skill name')
      const confirm = optionalBoolean(Reflect.get(payload, 'confirm'))
      const expectedCurrentHash = optionalHash(Reflect.get(payload, 'expectedCurrentHash'))
      const expectedIncomingHash = optionalHash(Reflect.get(payload, 'expectedIncomingHash'))
      if (confirm === null || expectedCurrentHash === null || expectedIncomingHash === null) {
        return failure(400, 'invalid-request', 'confirmation fields are malformed')
      }
      return operation<UpdateResult>(() => manager.update(name, confirm, expectedCurrentHash, expectedIncomingHash))
    }

    if (action === 'uninstall') {
      const name = Reflect.get(payload, 'name')
      if (!isSkillName(name)) return failure(400, 'invalid-name', 'invalid skill name')
      const confirm = optionalBoolean(Reflect.get(payload, 'confirm'))
      const expectedCurrentHash = optionalHash(Reflect.get(payload, 'expectedCurrentHash'))
      if (confirm === null || expectedCurrentHash === null) {
        return failure(400, 'invalid-request', 'confirmation fields are malformed')
      }
      return operation<UninstallResult>(() => manager.uninstall(name, confirm, expectedCurrentHash))
    }

    return failure(400, 'unknown-action', 'unsupported action')
  }
}

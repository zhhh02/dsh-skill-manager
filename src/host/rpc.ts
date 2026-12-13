/** Authenticated JSON RPC surface for the settings page. */

import {
  MAX_RPC_BODY_BYTES,
  type ListPayload,
  type RpcResponse,
} from '../shared/protocol.ts'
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
  if (request.body === null) return ''
  const reader = request.body.getReader()
  const chunks: Uint8Array[] = []
  let total = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) break
      total += value.byteLength
      if (total > maxBytes) {
        await reader.cancel()
        return undefined
      }
      chunks.push(value)
    }
  } finally {
    reader.releaseLock()
  }
  return Buffer.concat(chunks.map(chunk => Buffer.from(chunk))).toString('utf8')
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
    if (action !== 'list') {
      return failure(400, 'unknown-action', 'unsupported action')
    }

    try {
      const data: ListPayload = await manager.list()
      return jsonResponse(200, { ok: true, data })
    } catch (error) {
      logger?.error('skill-manager: list failed', error)
      return failure(500, 'internal', 'the Host could not read the managed skill list')
    }
  }
}
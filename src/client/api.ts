/** Browser-side call into the authenticated Host route. */

import {
  RPC_CLIENT_PATH,
  type ListPayload,
  type RpcResponse,
  type SearchPayload,
} from '../shared/protocol.ts'

interface PageTransport {
  readonly fetch?: (input: string | URL, init?: RequestInit) => Promise<Response>
}

/** A failed Host RPC with its stable machine code. */
export class HostRequestError extends Error {
  readonly code: string

  constructor(code: string, message: string) {
    super(message)
    this.name = 'HostRequestError'
    this.code = code
  }
}

async function callRpc<T>(body: unknown, signal?: AbortSignal): Promise<T> {
  const url = new URL(RPC_CLIENT_PATH, document.baseURI)
  const carrier = (globalThis as { __DSH_TRANSPORT__?: PageTransport }).__DSH_TRANSPORT__?.fetch ?? fetch
  const response = await carrier(url.href, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
    ...(signal === undefined ? {} : { signal }),
  })

  const text = await response.text()
  let payload: RpcResponse<T>
  try {
    payload = JSON.parse(text) as RpcResponse<T>
  } catch {
    throw new HostRequestError('invalid-response', `Unexpected response from the Host (HTTP ${response.status})`)
  }
  if (!payload.ok) throw new HostRequestError(payload.error.code, payload.error.message)
  if (!response.ok) throw new HostRequestError(`http-${response.status}`, `The Host answered HTTP ${response.status}`)
  return payload.data
}

/** Read the offline managed-skill list. */
export function listManagedSkills(signal?: AbortSignal): Promise<ListPayload> {
  return callRpc<ListPayload>({ action: 'list' }, signal)
}

/** Search Skills.sh by keyword. */
export function searchSkills(query: string, signal?: AbortSignal): Promise<SearchPayload> {
  return callRpc<SearchPayload>({ action: 'search', query }, signal)
}
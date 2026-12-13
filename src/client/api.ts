/** Browser-side call into the authenticated Host route. */

import { RPC_CLIENT_PATH, type ListPayload, type RpcResponse } from '../shared/protocol.ts'

interface PageTransport {
  readonly fetch?: (input: string | URL, init?: RequestInit) => Promise<Response>
}

/**
 * Read the offline managed-skill list. The page resolves the route against its
 * document base so a path-prefixing proxy keeps working, and reuses the shell
 * transport when the Host runs in another execution context.
 */
export async function listManagedSkills(signal?: AbortSignal): Promise<ListPayload> {
  const url = new URL(RPC_CLIENT_PATH, document.baseURI)
  const carrier = (globalThis as { __DSH_TRANSPORT__?: PageTransport }).__DSH_TRANSPORT__?.fetch ?? fetch
  const response = await carrier(url.href, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ action: 'list' }),
    ...(signal === undefined ? {} : { signal }),
  })

  const text = await response.text()
  let payload: RpcResponse<ListPayload>
  try {
    payload = JSON.parse(text) as RpcResponse<ListPayload>
  } catch {
    throw new Error(`Unexpected response from the Host (HTTP ${response.status})`)
  }
  if (!payload.ok) throw new Error(payload.error.message)
  if (!response.ok) throw new Error(`The Host answered HTTP ${response.status}`)
  return payload.data
}
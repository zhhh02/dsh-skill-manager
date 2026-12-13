/**
 * Host half: claim one authenticated `/api` route for the browser settings
 * section. The empty Host surface keeps all filesystem work behind validated
 * actions; the page never supplies a path or URL.
 */

import { RPC_PATH } from '../shared/protocol.ts'
import { SkillManager } from './manager.ts'
import { createRpcRoute } from './rpc.ts'
import type { HostContext } from './types.ts'

/** Cordis plugin name. */
export const name = 'skill-manager'

/** The authenticated route registry must exist before the route is claimed. */
export const inject = ['connection']

/** Register the skill-manager RPC route. */
export function apply(ctx: HostContext): void {
  const manager = new SkillManager()
  const route = createRpcRoute(manager, ctx.logger)
  ctx.effect(
    () => ctx.connection.fetch.register({
      path: RPC_PATH,
      methods: ['POST'],
      requestBody: 'buffered',
      fetch: route,
    }),
    'skill-manager: authenticated RPC route',
  )
}
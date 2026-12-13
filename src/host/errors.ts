/** Stable operation errors mapped to HTTP responses by the RPC layer. */

export type SkillOperationCode =
  | 'invalid-source'
  | 'invalid-name'
  | 'not-managed'
  | 'local-modified'
  | 'conflict'
  | 'state-changed'
  | 'source-unavailable'
  | 'invalid-snapshot'
  | 'io-error'

export class SkillOperationError extends Error {
  readonly code: SkillOperationCode
  readonly status: number

  constructor(code: SkillOperationCode, status: number, message: string) {
    super(message)
    this.name = 'SkillOperationError'
    this.code = code
    this.status = status
  }
}

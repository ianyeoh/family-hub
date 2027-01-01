import type { RejectReason } from './document-rules'

export class Rejected extends Error {
  constructor(readonly reason: RejectReason) {
    super(reason)
  }
}

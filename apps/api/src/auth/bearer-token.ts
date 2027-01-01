const BEARER = /^Bearer (\S+)$/
const DEVICE = /^Device fhd_[A-Za-z0-9_-]{43}$/

export function readBearerToken(header: string | undefined): string | null {
  return header === undefined ? null : (BEARER.exec(header)?.[1] ?? null)
}

export function isWellFormedDeviceHeader(header: string | undefined): boolean {
  return header !== undefined && DEVICE.test(header)
}

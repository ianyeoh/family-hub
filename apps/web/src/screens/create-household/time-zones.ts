export function deviceTimeZone(): string {
  return new Intl.DateTimeFormat().resolvedOptions().timeZone
}

export function listTimeZones(device: string): string[] {
  const zones = Intl.supportedValuesOf('timeZone')
  return zones.includes(device) ? zones : [device, ...zones]
}

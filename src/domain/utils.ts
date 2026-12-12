export function makeId(prefix = 'id'): string {
  const cryptoApi = globalThis.crypto
  if (cryptoApi && typeof cryptoApi.randomUUID === 'function') {
    return `${prefix}-${cryptoApi.randomUUID()}`
  }
  return `${prefix}-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 9)}`
}

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value))
}

export function roundTo(value: number, decimals: number): number {
  const factor = 10 ** decimals
  return Math.round(value * factor) / factor
}

export function roundHalfEven(value: number): number {
  const floor = Math.floor(value)
  const fraction = value - floor
  if (Math.abs(fraction - 0.5) < 1e-9) {
    return floor % 2 === 0 ? floor : floor + 1
  }
  return Math.round(value)
}

export function roundHalfEvenToTenth(value: number): number {
  return roundHalfEven(value * 10) / 10
}

export function sanitizeInteger(value: number, fallback = 0, min = -99, max = 99): number {
  if (!Number.isFinite(value)) return fallback
  return clamp(Math.trunc(value), min, max)
}

export function sum(values: number[]): number {
  return values.reduce((total, value) => total + value, 0)
}

export function formatSigned(value: number): string {
  return value > 0 ? `+${value}` : `${value}`
}

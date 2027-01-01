import { readdirSync } from 'node:fs'
import { createRequire } from 'node:module'
import { dirname, join } from 'node:path'
import { pathToFileURL } from 'node:url'

type BigNumberLike = { toString: (radix: number) => string }

type BigNumberClass = {
  new (value: string, radix: number): BigNumberLike
  prototype: object
}

export function powMod(base: bigint, exponent: bigint, modulus: bigint): bigint {
  let result = 1n
  let factor = ((base % modulus) + modulus) % modulus
  let remaining = exponent
  while (remaining > 0n) {
    if (remaining & 1n) result = (result * factor) % modulus
    factor = (factor * factor) % modulus
    remaining >>= 1n
  }
  return result
}

function toBigInt(value: BigNumberLike): bigint {
  const hex = value.toString(16)
  return hex.startsWith('-') ? -BigInt(`0x${hex.slice(1)}`) : BigInt(`0x${hex}`)
}

function isBigNumberClass(value: unknown): value is BigNumberClass {
  return typeof value === 'function' && typeof Reflect.get(value, 'prototype') === 'object'
}

function isBigNumber(value: unknown): value is BigNumberLike {
  return (
    typeof value === 'object' &&
    value !== null &&
    typeof Reflect.get(value, 'toString') === 'function'
  )
}

async function loadBigNumberClass(): Promise<BigNumberClass> {
  const entry = createRequire(import.meta.url).resolve('amazon-cognito-identity-js')
  const directory = dirname(entry)
  const file = readdirSync(directory).find((name) => /^BigInteger-.+\.js$/.test(name))
  if (file === undefined)
    throw new Error('BigInteger module not found in amazon-cognito-identity-js')
  const loaded: unknown = await import(pathToFileURL(join(directory, file)).href)
  const candidate: unknown = Reflect.get(Object(loaded), 'default')
  if (!isBigNumberClass(candidate)) throw new Error('BigInteger export not found')
  return candidate
}

export async function installNativeModPow(): Promise<void> {
  const BigNumber = await loadBigNumberClass()
  function nativeModPow(
    this: unknown,
    exponent: unknown,
    modulus: unknown,
  ): Promise<BigNumberLike> {
    if (!isBigNumber(this) || !isBigNumber(exponent) || !isBigNumber(modulus)) {
      return Promise.reject(new TypeError('modPow needs big numbers'))
    }
    const result = powMod(toBigInt(this), toBigInt(exponent), toBigInt(modulus))
    return Promise.resolve(new BigNumber(result.toString(16), 16))
  }
  Object.defineProperty(BigNumber.prototype, 'modPow', {
    value: nativeModPow,
    configurable: true,
    writable: true,
  })
}

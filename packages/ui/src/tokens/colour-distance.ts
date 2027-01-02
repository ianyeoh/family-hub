export type Vision = 'normal' | 'protan' | 'deutan' | 'tritan'
type Vector = readonly [number, number, number]
type Matrix = readonly [Vector, Vector, Vector]

const SRGB_LINEAR_THRESHOLD = 0.04045
const CHANNEL_MAX = 255
const WHITE: Vector = [0.95047, 1, 1.08883]
const XYZ_ROWS: Matrix = [
  [0.4124, 0.3576, 0.1805],
  [0.2126, 0.7152, 0.0722],
  [0.0193, 0.1192, 0.9505],
]
const LAB_EPSILON = 0.008856
const LAB_SLOPE = 7.787
const LAB_OFFSET = 16 / 116
const DEFICIENCY: Record<Exclude<Vision, 'normal'>, Matrix> = {
  protan: [
    [0.152286, 1.052583, -0.204868],
    [0.114503, 0.786281, 0.099216],
    [-0.003882, -0.048116, 1.051998],
  ],
  deutan: [
    [0.367322, 0.860646, -0.227968],
    [0.280085, 0.672501, 0.047413],
    [-0.01182, 0.04294, 0.968881],
  ],
  tritan: [
    [1.255528, -0.076749, -0.178779],
    [-0.078411, 0.930809, 0.147602],
    [0.004733, 0.691367, 0.3039],
  ],
}

function toLinear(channel: number): number {
  const scaled = channel / CHANNEL_MAX
  return scaled <= SRGB_LINEAR_THRESHOLD ? scaled / 12.92 : ((scaled + 0.055) / 1.055) ** 2.4
}

function linearRgb(colour: string): Vector {
  const hex = colour.replace('#', '')
  const channel = (start: number): number => toLinear(parseInt(hex.slice(start, start + 2), 16))
  return [channel(0), channel(2), channel(4)]
}

function multiply(matrix: Matrix, vector: Vector): Vector {
  const row = (values: Vector): number =>
    values[0] * vector[0] + values[1] * vector[1] + values[2] * vector[2]
  return [row(matrix[0]), row(matrix[1]), row(matrix[2])]
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value))
}

function labAxis(value: number): number {
  return value > LAB_EPSILON ? Math.cbrt(value) : LAB_SLOPE * value + LAB_OFFSET
}

function toLab(colour: string, vision: Vision): Vector {
  const seen = linearRgb(colour)
  const rgb = vision === 'normal' ? seen : multiply(DEFICIENCY[vision], seen)
  const [x, y, z] = multiply(XYZ_ROWS, [clamp(rgb[0]), clamp(rgb[1]), clamp(rgb[2])])
  const fx = labAxis(x / WHITE[0])
  const fy = labAxis(y / WHITE[1])
  const fz = labAxis(z / WHITE[2])
  return [116 * fy - 16, 500 * (fx - fy), 200 * (fy - fz)]
}

export function colourDistance(first: string, second: string, vision: Vision): number {
  const a = toLab(first, vision)
  const b = toLab(second, vision)
  return Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2])
}

import fs from 'node:fs'
import zlib from 'node:zlib'

function paethPredictor(a, b, c) {
  const p = a + b - c
  const pa = Math.abs(p - a)
  const pb = Math.abs(p - b)
  const pc = Math.abs(p - c)
  if (pa <= pb && pa <= pc) return a
  if (pb <= pc) return b
  return c
}

/**
 * Decodes an 8-bit RGB/RGBA PNG buffer into { width, height, channels, data } using built-in node:zlib.
 */
export function decodePng(filePath) {
  const buf = fs.readFileSync(filePath)
  let offset = 8 // Skip 8-byte PNG signature
  let width = 0
  let height = 0
  let colorType = 6
  const idatChunks = []

  while (offset < buf.length) {
    const length = buf.readUInt32BE(offset)
    const type = buf.toString('ascii', offset + 4, offset + 8)
    const dataStart = offset + 8
    const dataEnd = dataStart + length
    if (type === 'IHDR') {
      width = buf.readUInt32BE(dataStart)
      height = buf.readUInt32BE(dataStart + 4)
      colorType = buf.readUInt8(dataStart + 9)
    } else if (type === 'IDAT') {
      idatChunks.push(buf.subarray(dataStart, dataEnd))
    } else if (type === 'IEND') {
      break
    }
    offset = dataEnd + 4 // +4 CRC
  }

  const channels = colorType === 2 ? 3 : 4
  const raw = zlib.inflateSync(Buffer.concat(idatChunks))
  const stride = width * channels
  const pixels = Buffer.alloc(height * stride)

  let inIdx = 0
  for (let y = 0; y < height; y++) {
    const filter = raw[inIdx++]
    const rowStart = y * stride
    for (let x = 0; x < stride; x++) {
      const val = raw[inIdx++]
      const left = x >= channels ? pixels[rowStart + x - channels] : 0
      const up = y > 0 ? pixels[rowStart - stride + x] : 0
      const upLeft = y > 0 && x >= channels ? pixels[rowStart - stride + x - channels] : 0
      let recon = val
      if (filter === 1) recon = (val + left) & 0xff
      else if (filter === 2) recon = (val + up) & 0xff
      else if (filter === 3) recon = (val + ((left + up) >> 1)) & 0xff
      else if (filter === 4) recon = (val + paethPredictor(left, up, upLeft)) & 0xff
      pixels[rowStart + x] = recon
    }
  }

  return { width, height, channels, data: pixels }
}

/**
 * Counts pixels matching predicate(r, g, b) inside a radius around (cx, cy).
 */
export function countMatchingPixelsNear(filePath, cx, cy, radiusPx, predicate) {
  const { width, height, channels, data } = decodePng(filePath)
  const x0 = Math.max(0, Math.floor(cx - radiusPx))
  const x1 = Math.min(width - 1, Math.ceil(cx + radiusPx))
  const y0 = Math.max(0, Math.floor(cy - radiusPx))
  const y1 = Math.min(height - 1, Math.ceil(cy + radiusPx))

  let count = 0
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idx = (y * width + x) * channels
      const r = data[idx]
      const g = data[idx + 1]
      const b = data[idx + 2]
      if (predicate(r, g, b)) count++
    }
  }
  return count
}

export const isFlameOrSparkPixel = (r, g, b) => r >= 208 && g >= 95 && g <= 195 && b <= 65
export const isSprayMistPixel = (r, g, b) => r < 145 && g >= 165 && b >= 160 && b > r + 35

/**
 * Counts pixels inside radiusPx around (cx, cy) that match predicate in fileOn
 * and do NOT match predicate in fileOff (differential effect check).
 */
export function countPixelDiffNear(fileOn, fileOff, cx, cy, radiusPx, predicate) {
  const on = decodePng(fileOn)
  const off = decodePng(fileOff)
  const w = Math.min(on.width, off.width)
  const h = Math.min(on.height, off.height)
  const x0 = Math.max(0, Math.floor(cx - radiusPx))
  const x1 = Math.min(w - 1, Math.ceil(cx + radiusPx))
  const y0 = Math.max(0, Math.floor(cy - radiusPx))
  const y1 = Math.min(h - 1, Math.ceil(cy + radiusPx))

  let diffCount = 0
  for (let y = y0; y <= y1; y++) {
    for (let x = x0; x <= x1; x++) {
      const idxOn = (y * on.width + x) * on.channels
      const idxOff = (y * off.width + x) * off.channels
      const matchOn = predicate(on.data[idxOn], on.data[idxOn + 1], on.data[idxOn + 2])
      const matchOff = predicate(off.data[idxOff], off.data[idxOff + 1], off.data[idxOff + 2])
      if (matchOn && !matchOff) diffCount++
    }
  }
  return diffCount
}

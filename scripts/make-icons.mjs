// Generates PWA icons (192 and 512) as PNGs from an inline SVG wallet mark.
import { writeFileSync } from 'node:fs'
import { deflateSync } from 'node:zlib'

const SIZE = parseInt(process.argv[2] || '512', 10)

// Draw a rounded-rect wallet on an RGBA pixel buffer.
const px = new Uint8Array(SIZE * SIZE * 4)
const S = SIZE / 512

function setPx(x, y, r, g, b, a = 255) {
  const i = (y * SIZE + x) * 4
  px[i] = r; px[i + 1] = g; px[i + 2] = b; px[i + 3] = a
}

const radius = 112 * S
const brand = [21, 59, 53]
const mint = [127, 214, 187]

for (let y = 0; y < SIZE; y++) {
  for (let x = 0; x < SIZE; x++) {
    // rounded-rect coverage via signed distance to rounded corner
    const cx = x < radius ? radius : x > SIZE - radius ? SIZE - radius : x
    const cy = y < radius ? radius : y > SIZE - radius ? SIZE - radius : y
    const dist = Math.hypot(x - cx, y - cy)
    const inBody = x >= 0 && x < SIZE && y >= 0 && y < SIZE && (dist <= radius || (x >= radius && x < SIZE - radius) || (y >= radius && y < SIZE - radius))
    if (!inBody) continue
    const aa = dist > radius - 1.5 ? Math.max(0, Math.min(1, (radius - dist) / 1.5)) : 1
    // wallet body: centered rounded rect
    const wx0 = 128 * S, wx1 = 384 * S, wy0 = 196 * S, wy1 = 404 * S, wr = 28 * S
    const wcx = Math.max(wx0 + wr, Math.min(x, wx1 - wr))
    const wcy = Math.max(wy0 + wr, Math.min(y, wy1 - wr))
    const wd = Math.hypot(x - wcx, y - wcy)
    const inWallet = x >= wx0 && x <= wx1 && y >= wy0 && y <= wy1 && wd <= wr
    // flap (top arc)
    const fy = 236 * S
    const inFlap = inWallet && y <= fy
    // clasp circle
    const cd = Math.hypot(x - 322 * S, y - 300 * S)
    const inClasp = cd <= 26 * S
    if (inClasp) setPx(x, y, ...mint, Math.round(255 * aa))
    else if (inFlap) setPx(x, y, ...mint, Math.round(255 * aa))
    else setPx(x, y, ...brand, Math.round(255 * aa))
  }
}

// Encode PNG
const crcTable = []
for (let n = 0; n < 256; n++) {
  let c = n
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1
  crcTable[n] = c >>> 0
}
function crc32(buf) {
  let c = 0xffffffff
  for (const b of buf) c = crcTable[(c ^ b) & 0xff] ^ (c >>> 8)
  return (c ^ 0xffffffff) >>> 0
}
function chunk(type, data) {
  const len = Buffer.alloc(4)
  len.writeUInt32BE(data.length)
  const body = Buffer.concat([Buffer.from(type), data])
  const crc = Buffer.alloc(4)
  crc.writeUInt32BE(crc32(body))
  return Buffer.concat([len, body, crc])
}
const ihdr = Buffer.alloc(13)
ihdr.writeUInt32BE(SIZE, 0)
ihdr.writeUInt32BE(SIZE, 4)
ihdr[8] = 8; ihdr[9] = 6 // 8-bit RGBA
const raw = Buffer.alloc(SIZE * (SIZE * 4 + 1))
for (let y = 0; y < SIZE; y++) {
  raw[y * (SIZE * 4 + 1)] = 0
  Buffer.from(px.buffer, y * SIZE * 4, SIZE * 4).copy(raw, y * (SIZE * 4 + 1) + 1)
}
const png = Buffer.concat([
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
  chunk('IHDR', ihdr),
  chunk('IDAT', deflateSync(raw)),
  chunk('IEND', Buffer.alloc(0)),
])
writeFileSync(new URL(`../public/icon-${SIZE}.png`, import.meta.url), png)
console.log(`wrote public/icon-${SIZE}.png (${png.length} bytes)`)

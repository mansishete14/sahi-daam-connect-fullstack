import { mkdirSync, writeFileSync } from "node:fs";
import path from "node:path";
import { deflateSync } from "node:zlib";

// CRC32 table for PNG chunks.
const CRC_TABLE = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  CRC_TABLE[n] = c >>> 0;
}

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i += 1) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const typeBuf = Buffer.from(type, "ascii");
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function encodePng(size, rgba) {
  const signature = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0;
    rgba.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    signature,
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function sdfRoundRect(x, y, halfW, halfH, r) {
  const qx = Math.abs(x) - (halfW - r);
  const qy = Math.abs(y) - (halfH - r);
  const outside = Math.hypot(Math.max(qx, 0), Math.max(qy, 0));
  const inside = Math.min(Math.max(qx, qy), 0);
  return outside + inside - r;
}

function sdfCapsule(px, py, ax, ay, bx, by, r) {
  const pax = px - ax;
  const pay = py - ay;
  const bax = bx - ax;
  const bay = by - ay;
  const h = Math.max(0, Math.min(1, (pax * bax + pay * bay) / (bax * bax + bay * bay)));
  return Math.hypot(pax - bax * h, pay - bay * h) - r;
}

function sdfWheat(u, v) {
  // Normalized coordinates [-1, 1], centered wheat ear pointing slightly upright.
  let d = sdfCapsule(u, v, 0, 0.56, 0, -0.44, 0.042);
  const grainPairs = [
    [-0.3, 0.16, 0.12],
    [-0.1, 0.21, 0.135],
    [0.12, 0.21, 0.135],
    [0.32, 0.16, 0.115],
  ];
  for (const [gy, dx, dy] of grainPairs) {
    d = Math.min(d, sdfCapsule(u, v, 0, gy + 0.04, -dx, gy - dy, 0.068));
    d = Math.min(d, sdfCapsule(u, v, 0, gy + 0.04, dx, gy - dy, 0.068));
  }
  d = Math.min(d, sdfCapsule(u, v, 0, -0.34, 0, -0.58, 0.065));
  return d;
}

function renderIcon(size, maskable) {
  const rgba = Buffer.alloc(size * size * 4);
  const bgR = 0x5a;
  const bgG = 0xa4;
  const bgB = 0x69;
  const scale = maskable ? 0.62 : 0.72;
  const aa = 1.5 / size;

  for (let y = 0; y < size; y += 1) {
    const ny = ((y + 0.5) / size) * 2 - 1;
    for (let x = 0; x < size; x += 1) {
      const nx = ((x + 0.5) / size) * 2 - 1;
      const idx = (y * size + x) * 4;

      // Full bleed square for maskable icons, rounded square otherwise.
      const bgAlpha = maskable
        ? 1
        : Math.max(0, Math.min(1, 0.5 - sdfRoundRect(nx, ny, 0.96, 0.96, 0.36) / (aa * 2)));

      if (bgAlpha <= 0) continue;

      const wheatDist = sdfWheat(nx / scale, ny / scale);
      const wheatAlpha = Math.max(0, Math.min(1, 0.5 - wheatDist / ((aa / scale) * 2)));

      const r = Math.round(bgR * (1 - wheatAlpha) + 255 * wheatAlpha);
      const g = Math.round(bgG * (1 - wheatAlpha) + 255 * wheatAlpha);
      const b = Math.round(bgB * (1 - wheatAlpha) + 255 * wheatAlpha);

      rgba[idx] = r;
      rgba[idx + 1] = g;
      rgba[idx + 2] = b;
      rgba[idx + 3] = Math.round(bgAlpha * 255);
    }
  }
  return encodePng(size, rgba);
}

const outDir = path.resolve(process.cwd(), "public/icons");
mkdirSync(outDir, { recursive: true });
writeFileSync(path.join(outDir, "icon-192.png"), renderIcon(192, false));
writeFileSync(path.join(outDir, "icon-512.png"), renderIcon(512, false));
writeFileSync(path.join(outDir, "icon-maskable-512.png"), renderIcon(512, true));
console.log("Generated PWA icons in public/icons/");

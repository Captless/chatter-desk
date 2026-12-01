import { deflateSync } from "node:zlib";
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const root = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const outDir = resolve(root, "public/icons");

const pine = [46, 96, 77];
const cream = [253, 252, 250];

const crcTable = new Uint32Array(256);
for (let n = 0; n < 256; n += 1) {
  let c = n;
  for (let k = 0; k < 8; k += 1) {
    c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  }
  crcTable[n] = c >>> 0;
}

function crc32(bytes) {
  let c = 0xffffffff;
  for (const byte of bytes) {
    c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function chunk(type, data) {
  const length = Buffer.alloc(4);
  length.writeUInt32BE(data.length, 0);
  const body = Buffer.concat([Buffer.from(type, "ascii"), data]);
  const crc = Buffer.alloc(4);
  crc.writeUInt32BE(crc32(body), 0);
  return Buffer.concat([length, body, crc]);
}

function encodePng(size, pixels) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(size, 0);
  ihdr.writeUInt32BE(size, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  const raw = Buffer.alloc(size * (size * 4 + 1));
  for (let y = 0; y < size; y += 1) {
    const rowStart = y * (size * 4 + 1);
    raw[rowStart] = 0; // filter: none
    pixels.copy(raw, rowStart + 1, y * size * 4, (y + 1) * size * 4);
  }
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw, { level: 9 })),
    chunk("IEND", Buffer.alloc(0)),
  ]);
}

function insideGlyph(px, py, size, scale) {
  const cx = size / 2;
  const cy = size / 2;
  const dx = (px - cx) / (size * scale);
  const dy = (py - cy) / (size * scale);
  const radius = Math.hypot(dx, dy);
  if (radius < 0.18 || radius > 0.32) return false;
  const angle = ((Math.atan2(dy, dx) * 180) / Math.PI + 360) % 360;
  return angle >= 34 && angle <= 326;
}

function makeIcon(size, scale) {
  const pixels = Buffer.alloc(size * size * 4);
  for (let y = 0; y < size; y += 1) {
    for (let x = 0; x < size; x += 1) {
      let hits = 0;
      for (let sy = 0; sy < 2; sy += 1) {
        for (let sx = 0; sx < 2; sx += 1) {
          if (insideGlyph(x + (sx + 0.5) / 2, y + (sy + 0.5) / 2, size, scale)) {
            hits += 1;
          }
        }
      }
      const coverage = hits / 4;
      const offset = (y * size + x) * 4;
      for (let channel = 0; channel < 3; channel += 1) {
        pixels[offset + channel] = Math.round(
          pine[channel] + (cream[channel] - pine[channel]) * coverage,
        );
      }
      pixels[offset + 3] = 255;
    }
  }
  return encodePng(size, pixels);
}

mkdirSync(outDir, { recursive: true });
writeFileSync(resolve(outDir, "icon-192.png"), makeIcon(192, 1));
writeFileSync(resolve(outDir, "icon-512.png"), makeIcon(512, 1));
writeFileSync(resolve(outDir, "icon-maskable-512.png"), makeIcon(512, 0.78));
console.log("Wrote public/icons/icon-192.png, icon-512.png, icon-maskable-512.png");

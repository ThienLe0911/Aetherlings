import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

type RGBA = [number, number, number, number];

// Aether Verdant Pixel Cozy Palette (Reference Cozy Indie Pixel x Stardew Valley)
const PAL: Record<string, RGBA> = {
  '.': [0, 0, 0, 0],
  K: [38, 35, 53, 255], // #262335 uniform deep purple-navy outline
  S: [28, 25, 40, 120], // soft drop shadow

  // Olive / Moss Grass
  G0: [79, 114, 66, 255], // #4f7242 deep grass edge
  G1: [90, 119, 68, 255], // #5a7744 dark meadow
  G2: [108, 140, 80, 255], // #6c8c50 main olive grass
  G3: [124, 157, 92, 255], // #7c9d5c light olive grass
  G4: [152, 182, 111, 255], // #98b66f sunlit blade

  // Pine Trees (4-step scalloped foliage)
  P0: [38, 68, 58, 255], // #26443a pine shadow
  P1: [55, 98, 70, 255], // #376246 pine mid-dark
  P2: [79, 128, 78, 255], // #4f804e pine mid
  P3: [116, 160, 88, 255], // #74a058 pine bright
  P4: [152, 190, 108, 255], // #98be6c pine rim highlight

  // Autumn Trees
  A0: [76, 45, 58, 255], // #4c2d3a autumn dark
  A1: [109, 63, 74, 255], // #6d3f4a autumn mid-dark
  A2: [143, 86, 90, 255], // #8f565a autumn mid
  A3: [178, 115, 109, 255], // #b2736d autumn highlight

  // 3D Terracotta Banks & Cliffs
  B0: [71, 42, 44, 255], // #472a2c bank shadow
  B1: [107, 61, 58, 255], // #6b3d3a bank mid
  B2: [142, 84, 73, 255], // #8e5449 terracotta brick
  B3: [178, 115, 97, 255], // #b27361 bank top rim

  // 3-Depth Water & Foam
  W0: [75, 133, 144, 255], // #4b8590 deep water
  W1: [102, 159, 163, 255], // #669fa3 mid water
  W2: [138, 184, 180, 255], // #8ab8b4 shallow edge
  WF: [220, 238, 237, 255], // #dceeed crisp foam highlight

  // Stardew Wood, Dirt & Stone Paths
  D0: [125, 86, 66, 255], // #7d5642 path border
  D1: [181, 133, 92, 255], // #b5855c warm dirt/cobble
  D2: [207, 162, 118, 255], // #cfa276 warm light stone
  D3: [229, 197, 156, 255], // #e5c59c sunlit stone
  O0: [72, 42, 35, 255], // #482a23 oak dark
  O1: [117, 71, 52, 255], // #754734 oak mid
  O2: [165, 107, 73, 255], // #a56b49 oak plank
  O3: [207, 148, 104, 255], // #cf9468 oak highlight

  // Cottage & Lab Masonry/Roofs
  R0: [111, 47, 49, 255], // #6f2f31 red shingle dark
  R1: [159, 68, 61, 255], // #9f443d red shingle mid
  R2: [201, 97, 75, 255], // #c9614b red shingle bright
  R3: [228, 135, 99, 255], // #e48763 red shingle rim
  L0: [52, 78, 99, 255], // #344e63 slate blue dark
  L1: [77, 115, 138, 255], // #4d738a slate blue mid
  L2: [116, 161, 181, 255], // #74a1b5 slate blue light
  C0: [203, 187, 160, 255], // #cbbba0 cream shadow
  C1: [239, 226, 200, 255], // #efe2c8 cream wall
  C2: [251, 244, 228, 255], // #fbf4e4 cream bright

  // Stone / Brazier / Rock
  M0: [74, 72, 92, 255], // #4a485c stone dark
  M1: [114, 114, 134, 255], // #727286 stone mid
  M2: [158, 159, 174, 255], // #9e9fae stone bright
  M3: [200, 202, 210, 255], // #c8cad2 stone rim

  // Fire & Relic Glow
  F0: [201, 65, 43, 255], // #c9412b ember red
  F1: [238, 118, 45, 255], // #ee762d flame orange
  F2: [249, 186, 63, 255], // #f9ba3f flame gold
  F3: [255, 244, 168, 255], // #fff4a8 flame core
  WH: [255, 255, 255, 255], // #ffffff specular

  // Slimes & Critters & Characters
  S0: [58, 138, 82, 255], // green slime dark
  S1: [99, 199, 90, 255], // green slime mid
  S2: [169, 238, 121, 255], // green slime bright
  T0: [52, 132, 118, 255], // teal slime dark
  T1: [95, 196, 168, 255], // teal slime mid
  T2: [166, 238, 212, 255], // teal slime bright
  N0: [212, 110, 44, 255], // bloom orange dark
  N1: [246, 164, 66, 255], // bloom orange mid
  N2: [255, 217, 120, 255], // bloom orange rim
  SK: [244, 207, 176, 255], // skin
  SD: [216, 168, 136, 255], // skin shadow
  CY: [84, 189, 216, 255], // aether cyan
  PK: [238, 155, 166, 255] // flower pink
};

const CHAR_CODE_MAP: Record<string, RGBA> = {
  '.': PAL['.'],
  K: PAL.K,
  G: PAL.G2,
  g: PAL.G1,
  L: PAL.G3,
  l: PAL.G4,
  P: PAL.P2,
  p: PAL.P1,
  q: PAL.P0,
  H: PAL.P3,
  h: PAL.P4,
  A: PAL.A2,
  a: PAL.A1,
  b: PAL.A0,
  c: PAL.A3,
  O: PAL.O1,
  o: PAL.O0,
  u: PAL.O2,
  U: PAL.O3,
  M: PAL.M1,
  m: PAL.M0,
  n: PAL.M2,
  N: PAL.M3,
  F: PAL.F1,
  f: PAL.F0,
  Y: PAL.F2,
  y: PAL.F3,
  W: PAL.WH,
  S: PAL.S1,
  s: PAL.S0,
  z: PAL.S2,
  T: PAL.T1,
  t: PAL.T0,
  v: PAL.T2,
  E: PAL.N1,
  e: PAL.N0,
  r: PAL.N2,
  C: PAL.CY,
  w: PAL.W1,
  d: PAL.W0,
  i: PAL.W2,
  B: PAL.B2,
  k: PAL.B1,
  j: PAL.B0,
  R: PAL.R1,
  x: PAL.R0,
  X: PAL.R2,
  Z: PAL.D1,
  D: PAL.D2,
  I: PAL.C1,
  V: PAL.PK
};

class PixelSurface {
  readonly width: number;
  readonly height: number;
  readonly data: Uint8Array;

  constructor(width: number, height: number) {
    this.width = width;
    this.height = height;
    this.data = new Uint8Array(width * height * 4);
  }

  pset(x: number, y: number, color: RGBA): void {
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    if (ix < 0 || iy < 0 || ix >= this.width || iy >= this.height) return;
    if (color[3] === 0) return;
    const idx = (iy * this.width + ix) * 4;
    if (color[3] === 255) {
      this.data[idx] = color[0];
      this.data[idx + 1] = color[1];
      this.data[idx + 2] = color[2];
      this.data[idx + 3] = 255;
    } else {
      const a = color[3] / 255;
      const inv = 1 - a;
      this.data[idx] = Math.round(color[0] * a + this.data[idx] * inv);
      this.data[idx + 1] = Math.round(color[1] * a + this.data[idx + 1] * inv);
      this.data[idx + 2] = Math.round(color[2] * a + this.data[idx + 2] * inv);
      this.data[idx + 3] = Math.min(255, Math.round(color[3] + this.data[idx + 3] * inv));
    }
  }

  rect(x: number, y: number, w: number, h: number, color: RGBA): void {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        this.pset(px, py, color);
      }
    }
  }

  borderRect(x: number, y: number, w: number, h: number, fill: RGBA, border: RGBA): void {
    this.rect(x, y, w, h, fill);
    for (let px = x; px < x + w; px++) {
      this.pset(px, y, border);
      this.pset(px, y + h - 1, border);
    }
    for (let py = y; py < y + h; py++) {
      this.pset(x, py, border);
      this.pset(x + w - 1, py, border);
    }
  }

  drawAscii(ox: number, oy: number, rows: string[], overrides?: Record<string, RGBA>): void {
    for (let y = 0; y < rows.length; y++) {
      const row = rows[y];
      for (let x = 0; x < row.length; x++) {
        const ch = row[x];
        if (ch === '.' || ch === ' ') continue;
        const c = overrides?.[ch] ?? CHAR_CODE_MAP[ch];
        if (c) this.pset(ox + x, oy + y, c);
      }
    }
  }

  toPngBuffer(): Buffer {
    const raw = Buffer.alloc((this.width * 4 + 1) * this.height);
    for (let y = 0; y < this.height; y++) {
      const rowStart = y * (this.width * 4 + 1);
      raw[rowStart] = 0;
      const srcStart = y * this.width * 4;
      Buffer.from(this.data.buffer, srcStart, this.width * 4).copy(raw, rowStart + 1);
    }
    const compressed = zlib.deflateSync(raw, { level: 9 });

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8;
    ihdr[9] = 6;

    const sig = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    return Buffer.concat([
      sig,
      makePngChunk('IHDR', ihdr),
      makePngChunk('IDAT', compressed),
      makePngChunk('IEND', Buffer.alloc(0))
    ]);
  }
}

const CRC_TABLE = (() => {
  const table = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) {
      c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
    }
    table[n] = c >>> 0;
  }
  return table;
})();

function crc32(buf: Buffer): number {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function makePngChunk(type: string, data: Buffer): Buffer {
  const typeBuf = Buffer.from(type, 'ascii');
  const lenBuf = Buffer.alloc(4);
  lenBuf.writeUInt32BE(data.length, 0);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function paintScallopedTree(s: PixelSurface, ox: number, oy: number, autumn: boolean): void {
  const c0 = autumn ? PAL.A0 : PAL.P0;
  const c1 = autumn ? PAL.A1 : PAL.P1;
  const c2 = autumn ? PAL.A2 : PAL.P2;
  const c3 = autumn ? PAL.A3 : PAL.P3;
  const c4 = autumn ? PAL.F2 : PAL.P4;

  // Trunk & roots (centered in 24x30)
  s.borderRect(ox + 9, oy + 20, 6, 8, PAL.O1, PAL.K);
  s.rect(ox + 11, oy + 21, 2, 6, PAL.O2);
  s.pset(ox + 8, oy + 27, PAL.K);
  s.pset(ox + 15, oy + 27, PAL.K);
  s.pset(ox + 9, oy + 26, PAL.O0);
  s.pset(ox + 14, oy + 26, PAL.O0);

  // Scalloped tree silhouette rows (24px wide, 23px tall canopy)
  const canopyRows = [
    '..........KKKK..........',
    '........KKhhhhKK........',
    '.......KhHHHHHHhK.......',
    '......KhHHPPPPPHhK......',
    '.....KhHPPPPPPPPPhK.....',
    '....KhHPPpPPPPpPPPhK....',
    '....KpPPpqqPPqqpPPpK....',
    '...KKpqqKKKKKKKKqqpKK...',
    '..KhhPPPPPPPPPPPPPPppK..',
    '.KhHHPPPPPHHHPPPPPPppqK.',
    '.KhHPPPPPHHHPPPPPPPPpqK.',
    'KhHPPPPPPPPPPPPPPPPppqqK',
    'KpPPPpPPPPPPPPpPPPPpqqqK',
    '.KKppqqpPPPPPpqqppqqqKK.',
    '..KhhPPPPPPPPPPPPPPppK..',
    '.KhHHPPPPPHHHPPPPPPppqK.',
    'KhHPPPPPPPHHHPPPPPPPpqqK',
    'KhHPPpPPPPPPPPPPpPPPpqqK',
    'KpPPpqqPPpPPPpPPqqpPqqqK',
    'KKpqqqKKpqqqqqpKKqqqpKK.',
    '.KKKKK..KKKKKKK..KKKKK..',
    '........................',
    '........................'
  ];

  s.drawAscii(ox, oy, canopyRows, {
    K: PAL.K,
    q: c0,
    p: c1,
    P: c2,
    H: c3,
    h: c4
  });
}

function paintStardewCottage(s: PixelSurface, ox: number, oy: number): void {
  // 80x80 cozy cottage with stone chimney, tiled terracotta roof, timber walls, lit windows & flower boxes
  // Chimney at top-right (x=54..66, y=2..20)
  s.borderRect(ox + 54, oy + 4, 11, 18, PAL.M1, PAL.K);
  s.borderRect(ox + 52, oy + 2, 15, 4, PAL.M2, PAL.K);
  s.rect(ox + 56, oy + 7, 3, 2, PAL.M0);
  s.rect(ox + 60, oy + 11, 3, 2, PAL.M0);

  // Terracotta pitched roof (y=12..45)
  for (let row = 0; row < 34; row++) {
    const indent = Math.max(0, Math.floor((22 - row) * 0.6));
    const rx = ox + 4 + indent;
    const rw = 72 - indent * 2;
    const shade = row < 8 ? PAL.R3 : row < 18 ? PAL.R2 : row < 28 ? PAL.R1 : PAL.R0;
    s.rect(rx, oy + 12 + row, rw, 1, shade);
    s.pset(rx, oy + 12 + row, PAL.K);
    s.pset(rx + rw - 1, oy + 12 + row, PAL.K);
    // Shingle scallop pattern
    if (row % 5 === 4) {
      for (let sx = rx + 2 + ((row / 5) % 2) * 3; sx < rx + rw - 3; sx += 6) {
        s.rect(sx, oy + 12 + row, 4, 1, PAL.R0);
      }
    }
  }
  // Roof ridge & bottom eave trim
  s.rect(ox + 17, oy + 11, 46, 2, PAL.K);
  s.rect(ox + 4, oy + 45, 72, 2, PAL.K);
  s.rect(ox + 5, oy + 43, 70, 2, PAL.O2);

  // Cream timber-framed walls (y=46..75)
  s.borderRect(ox + 7, oy + 46, 66, 29, PAL.C1, PAL.K);
  s.rect(ox + 8, oy + 47, 64, 3, PAL.C0); // under-eave shadow
  // Stone foundation
  s.borderRect(ox + 7, oy + 70, 66, 6, PAL.M1, PAL.K);
  for (let sx = 10; sx < 70; sx += 9) {
    s.rect(ox + sx, oy + 71, 6, 3, PAL.M2);
    s.pset(ox + sx + 6, oy + 72, PAL.M0);
  }
  // Corner timber beams
  s.borderRect(ox + 7, oy + 46, 5, 25, PAL.O1, PAL.K);
  s.borderRect(ox + 68, oy + 46, 5, 25, PAL.O1, PAL.K);
  s.rect(ox + 12, oy + 58, 56, 2, PAL.O1);

  // Cozy oak front door (centered x=34..45, y=54..75)
  s.borderRect(ox + 33, oy + 53, 14, 23, PAL.O1, PAL.K);
  s.rect(ox + 35, oy + 55, 10, 19, PAL.O2);
  s.rect(ox + 37, oy + 57, 6, 6, PAL.O3);
  s.pset(ox + 43, oy + 65, PAL.F2); // brass doorknob
  s.borderRect(ox + 32, oy + 75, 16, 4, PAL.D2, PAL.K); // doorstep

  // Warm glowing windows + wooden shutters + flower boxes (left & right)
  for (const wx of [16, 52]) {
    s.borderRect(ox + wx, oy + 51, 12, 12, PAL.O0, PAL.K);
    s.rect(ox + wx + 2, oy + 53, 8, 8, PAL.F2);
    s.rect(ox + wx + 3, oy + 54, 6, 5, PAL.F3);
    s.rect(ox + wx + 5, oy + 53, 2, 8, PAL.O1);
    s.rect(ox + wx + 2, oy + 56, 8, 2, PAL.O1);
    // Flower box under window
    s.borderRect(ox + wx - 1, oy + 63, 14, 5, PAL.O2, PAL.K);
    s.rect(ox + wx + 1, oy + 61, 10, 2, PAL.G3);
    s.pset(ox + wx + 2, oy + 61, PAL.PK);
    s.pset(ox + wx + 6, oy + 60, PAL.F2);
    s.pset(ox + wx + 9, oy + 61, PAL.PK);
  }
}

function paintStardewLab(s: PixelSurface, ox: number, oy: number): void {
  // 112x88 Research Lab with slate-blue shingled roof, skylight crystal dome & wooden porch
  // Slate roof (y=8..44)
  for (let row = 0; row < 36; row++) {
    const indent = Math.max(0, Math.floor((18 - row) * 0.55));
    const rx = ox + 4 + indent;
    const rw = 104 - indent * 2;
    const shade = row < 9 ? PAL.L2 : row < 24 ? PAL.L1 : PAL.L0;
    s.rect(rx, oy + 8 + row, rw, 1, shade);
    s.pset(rx, oy + 8 + row, PAL.K);
    s.pset(rx + rw - 1, oy + 8 + row, PAL.K);
    if (row % 5 === 4) {
      for (let sx = rx + 2 + ((row / 5) % 2) * 3; sx < rx + rw - 3; sx += 7) {
        s.rect(sx, oy + 8 + row, 5, 1, PAL.L0);
      }
    }
  }
  s.rect(ox + 14, oy + 7, 84, 2, PAL.K);
  s.rect(ox + 4, oy + 44, 104, 2, PAL.K);
  s.rect(ox + 5, oy + 42, 102, 2, PAL.O2);

  // Crystal skylight dormer on roof center
  s.borderRect(ox + 44, oy + 16, 24, 16, PAL.O1, PAL.K);
  s.rect(ox + 47, oy + 19, 18, 10, PAL.CY);
  s.rect(ox + 49, oy + 20, 6, 4, PAL.WH);

  // Cream/stone walls (y=45..82)
  s.borderRect(ox + 8, oy + 45, 96, 37, PAL.C1, PAL.K);
  s.rect(ox + 9, oy + 46, 94, 3, PAL.C0);
  s.borderRect(ox + 8, oy + 76, 96, 7, PAL.M1, PAL.K);
  for (let sx = 12; sx < 98; sx += 10) {
    s.rect(ox + sx, oy + 77, 7, 4, PAL.M2);
  }
  for (const bx of [8, 38, 70, 99]) {
    s.borderRect(ox + bx, oy + 45, 5, 32, PAL.O1, PAL.K);
  }

  // Lab double door (x=47..64, y=54..82)
  s.borderRect(ox + 46, oy + 53, 20, 29, PAL.O0, PAL.K);
  s.rect(ox + 48, oy + 55, 7, 25, PAL.O2);
  s.rect(ox + 57, oy + 55, 7, 25, PAL.O2);
  s.rect(ox + 49, oy + 58, 5, 7, PAL.CY);
  s.rect(ox + 58, oy + 58, 5, 7, PAL.CY);
  s.borderRect(ox + 44, oy + 82, 24, 5, PAL.D2, PAL.K);

  // Lit laboratory windows
  for (const wx of [18, 78]) {
    s.borderRect(ox + wx, oy + 52, 16, 14, PAL.O0, PAL.K);
    s.rect(ox + wx + 2, oy + 54, 12, 10, PAL.F2);
    s.rect(ox + wx + 3, oy + 55, 10, 6, PAL.F3);
    s.rect(ox + wx + 7, oy + 54, 2, 10, PAL.O1);
    s.rect(ox + wx + 2, oy + 58, 12, 2, PAL.O1);
  }
}

function generateTilesetOverworld(): PixelSurface {
  // 256x256 sheet
  const s = new PixelSurface(256, 256);

  // 1. Grass variants (4 x 16x16 at y=0, x=0..63)
  for (let v = 0; v < 4; v++) {
    const ox = v * 16;
    s.rect(ox, 0, 16, 16, PAL.G2);
    for (let i = 0; i < 6; i++) {
      const gx = ox + ((i * 5 + v * 3) % 13) + 1;
      const gy = ((i * 7 + v * 5) % 12) + 2;
      s.pset(gx, gy, i % 2 === 0 ? PAL.G1 : PAL.G3);
      if (v === 1 && i === 2) s.pset(gx, gy - 1, PAL.C2);
      if (v === 2 && i === 3) s.pset(gx, gy - 1, PAL.F2);
      if (v === 3 && i === 1) s.pset(gx, gy - 1, PAL.PK);
    }
  }

  // 2. 3D Terracotta Water Banks (4 x 16x16 at y=0, x=64..127: N, S, W, E)
  // North bank (overhanging grass rim + 3D terracotta wall + deep water below)
  {
    const ox = 64;
    s.rect(ox, 0, 16, 16, PAL.W1);
    s.rect(ox, 0, 16, 3, PAL.G2);
    s.rect(ox, 3, 16, 1, PAL.K);
    s.rect(ox, 4, 16, 4, PAL.B2);
    s.rect(ox, 8, 16, 1, PAL.B0);
    s.rect(ox, 9, 16, 2, PAL.W2);
    for (let px = 0; px < 16; px += 4) {
      s.rect(ox + px + 1, 2, 2, 2, PAL.G3);
      s.pset(ox + px + 2, 5, PAL.B3);
      s.pset(ox + px, 10, PAL.WF);
    }
  }
  // South edge
  {
    const ox = 80;
    s.rect(ox, 0, 16, 16, PAL.W1);
    s.rect(ox, 11, 16, 2, PAL.W2);
    s.rect(ox, 13, 16, 2, PAL.B2);
    s.rect(ox, 15, 16, 1, PAL.K);
  }
  // West edge
  {
    const ox = 96;
    s.rect(ox, 0, 16, 16, PAL.W1);
    s.rect(ox, 0, 2, 16, PAL.B2);
    s.rect(ox + 2, 0, 1, 16, PAL.K);
    s.rect(ox + 3, 0, 2, 16, PAL.W2);
  }
  // East edge
  {
    const ox = 112;
    s.rect(ox, 0, 16, 16, PAL.W1);
    s.rect(ox + 11, 0, 2, 16, PAL.W2);
    s.rect(ox + 13, 0, 1, 16, PAL.K);
    s.rect(ox + 14, 0, 2, 16, PAL.B2);
  }

  // 3. Water & Foam 4 frames (4 x 16x16 at y=0, x=128..191)
  for (let f = 0; f < 4; f++) {
    const ox = 128 + f * 16;
    s.rect(ox, 0, 16, 16, PAL.W1);
    s.rect(ox + ((f * 3) % 10), 4, 5, 1, PAL.W2);
    s.rect(ox + ((f * 5 + 4) % 10), 11, 4, 1, PAL.W0);
    s.rect(ox + ((f * 4 + 2) % 12), 7, 3, 1, PAL.WF);
  }

  // 4. Stone Path & Wood Bridge (y=0, x=192..223)
  {
    const ox = 192;
    s.rect(ox, 0, 16, 16, PAL.D1);
    s.borderRect(ox + 2, 2, 5, 4, PAL.D2, PAL.D0);
    s.borderRect(ox + 9, 3, 5, 5, PAL.D3, PAL.D0);
    s.borderRect(ox + 4, 9, 6, 5, PAL.D2, PAL.D0);
  }
  {
    const ox = 208;
    s.rect(ox, 0, 16, 16, PAL.O1);
    for (let y = 0; y < 16; y += 4) {
      s.borderRect(ox + 1, y, 14, 4, PAL.O2, PAL.K);
      s.rect(ox + 3, y + 1, 10, 1, PAL.O3);
    }
  }

  // 5. Pine Tree & Autumn Tree (24x30 each at y=18)
  paintScallopedTree(s, 0, 18, false);
  paintScallopedTree(s, 24, 18, true);

  // 6. Stardew Cottage (80x80 at x=0, y=64) & Stardew Lab (112x88 at x=80, y=64)
  paintStardewCottage(s, 0, 64);
  paintStardewLab(s, 80, 64);

  return s;
}

function generateInteractiveObjects(): PixelSurface {
  // 256x128 sheet
  const s = new PixelSurface(256, 128);

  // Campfire 4 frames (16x16 at y=0, x=0..63)
  const flameOffsets = [0, 1, -1, 0];
  for (let f = 0; f < 4; f++) {
    const ox = f * 16;
    const dx = flameOffsets[f];
    const extraH = f % 2 === 1;
    // Crossed logs + stones at base
    s.drawAscii(ox, 0, [
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '..KMM......MMK..',
      '.KMnnMK..KMnnMK.',
      '.KmmKKooooKKmmK.',
      '..KKouUUUUuoKK..',
      '..KooOOOOOOooK..',
      '...KKKKKKKKKK...',
      '................'
    ]);
    // Animated crisp flame
    const rows = [
      extraH ? '.......KK.......' : '................',
      extraH ? '......KFFK......' : '.......KK.......',
      '......KFYK......',
      '.....KFFYFK.....',
      '....KfFYyYFK....',
      '....KfFYWyYK....',
      '....KfFYYyFK....',
      '.....KffFFK.....'
    ];
    for (let r = 0; r < rows.length; r++) {
      s.drawAscii(ox + dx, 2 + r, [rows[r]]);
    }
  }

  // Barrel (16x16 at x=64, y=0)
  s.drawAscii(64, 0, [
    '....KKKKKKKK....',
    '..KKuUUUUUUuKK..',
    '.KuoOOOOOOOOouK.',
    '.KoKKKKKKKKKKoK.',
    'KMmnnnnnnnnnnmMK',
    'KuoOOuUOOuUOOouK',
    'KuoOOuUOOuUOOouK',
    'KuoOOuUOOuUOOouK',
    'KuoOOuUOOuUOOouK',
    'KMmnnnnnnnnnnmMK',
    '.KoOOuUOOuUOOoK.',
    '.KoOOuUOOuUOOoK.',
    '..KooOOOOOOooK..',
    '...KKKKKKKKKK...',
    '................',
    '................'
  ]);

  // Wooden Crate (16x16 at x=80, y=0)
  s.drawAscii(80, 0, [
    '................',
    '.KKKKKKKKKKKKKK.',
    '.KuUUUUUUUUUUuK.',
    '.KuKKKKKKKKKKuK.',
    '.KuOoUUUUUUoOuK.',
    '.KuUOoUUUUoOUuK.',
    '.KuUUOoUUoOUUuK.',
    '.KuUUUooooUUUuK.',
    '.KuUUOoUUoOUUuK.',
    '.KuUOoUUUUoOUuK.',
    '.KuOoUUUUUUoOuK.',
    '.KuKKKKKKKKKKuK.',
    '.KooooooooooooK.',
    '.KKKKKKKKKKKKKK.',
    '................',
    '................'
  ]);

  // Tree Stump (16x16 at x=96, y=0)
  s.drawAscii(96, 0, [
    '................',
    '................',
    '................',
    '....KKKKKKKK....',
    '..KKuUUUUUUuKK..',
    '.KuUUIUUUUUIUuK.',
    '.KuKKKKKKKKKKuK.',
    '.KooOOuUUuOOooK.',
    '.KooOOuUUuOOooK.',
    '.KooOOuUUuOOooK.',
    'KoooOOuUUuOOoooK',
    'KoooKKKKKKKKoooK',
    '.KKK.GLLGLL.KKK.',
    '................',
    '................',
    '................'
  ]);

  // Mossy & Dark Boulders (16x16 x 2 at x=112..143, y=0)
  s.drawAscii(112, 0, [
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKNNNNNNKK...',
    '..KNNnnnnnnnMK..',
    '.KNNnnLLnnmmMMK.',
    '.KNnnLGLLmmmMMK.',
    '.KMnnnnmmmmmmMK.',
    '.KmmmmmmmmmmmMK.',
    '.KmmmmmmmmmmmMK.',
    '..KKmmmmmmmmKK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................'
  ]);
  s.drawAscii(128, 0, [
    '................',
    '................',
    '....KKKKKKKK....',
    '..KKnnnnnnnnKK..',
    '.KnnMMMMMMMMnnK.',
    '.KnMMMMMMMMMMnK.',
    '.KMMMMMMMMMMMMK.',
    '.KMmmmmmmmmmmMK.',
    '.KmmmmmmmmmmmmK.',
    '..KmmmmmmmmmmK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................',
    '................',
    '................'
  ]);

  // Signpost (16x16 at x=144, y=0)
  s.drawAscii(144, 0, [
    '................',
    '.KKKKKKKKKKKKKK.',
    '.KuUUUUUUUUUUuK.',
    '.KuIIIIIIIIIIuK.',
    '.KuUUUUUUUUUUuK.',
    '.KuIIIIIIIUUUuK.',
    '.KuUUUUUUUUUUuK.',
    '.KooooooooooooK.',
    '.KKKKKKKKKKKKKK.',
    '......KuuK......',
    '......KoOK......',
    '......KoOK......',
    '......KoOK......',
    '......KKKK......',
    '................',
    '................'
  ]);

  // Wood Bench (32x16 at x=160, y=0)
  s.borderRect(162, 3, 28, 5, PAL.O2, PAL.K);
  s.rect(164, 4, 24, 2, PAL.O3);
  s.borderRect(161, 8, 30, 5, PAL.O2, PAL.K);
  s.rect(163, 9, 26, 2, PAL.O3);
  s.borderRect(163, 13, 4, 3, PAL.O0, PAL.K);
  s.borderRect(185, 13, 4, 3, PAL.O0, PAL.K);

  // Stone Brazier / Torch Bowl 4 frames (16x24 at y=24, x=0..63)
  for (let f = 0; f < 4; f++) {
    const ox = f * 16;
    const dx = flameOffsets[f];
    const tall = f % 2 === 1;
    // Stone pedestal base
    s.drawAscii(ox, 24, [
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '................',
      '..KKKKKKKKKKKK..',
      '.KNNnnnnnnnnNMK.',
      '..KmmmmmmmmmMK..',
      '...KKmmMMmmKK...',
      '.....KmnnMK.....',
      '.....KmMMmK.....',
      '.....KmMMmK.....',
      '....KKmMMmKK....',
      '...KnnnmmnnnK...',
      '...KmmmmmmmmK...',
      '....KKKKKKKK....',
      '................',
      '................',
      '................'
    ]);
    // Flame inside bowl
    const bowlFlames = [
      tall ? '.......KK.......' : '................',
      tall ? '......KFFK......' : '.......KK.......',
      '......KFYK......',
      '.....KfFYyK.....',
      '.....KfYWyK.....',
      '....KKfYYYfK....',
      '....KffFFFFK....'
    ];
    for (let r = 0; r < bowlFlames.length; r++) {
      s.drawAscii(ox + dx, 24 + 4 + r, [bowlFlames[r]]);
    }
  }

  // Lantern post (16x24 at x=64, y=24)
  s.borderRect(69, 31, 6, 8, PAL.F2, PAL.K);
  s.rect(71, 33, 2, 4, PAL.F3);
  s.borderRect(68, 28, 8, 3, PAL.M0, PAL.K);
  s.borderRect(71, 39, 2, 8, PAL.O0, PAL.K);

  // Ancient Relic Stone closed 4 frames (16x20 at y=24, x=80..143)
  for (let f = 0; f < 4; f++) {
    const ox = 80 + f * 16;
    const core = f === 1 ? PAL.WH : f === 3 ? PAL.CY : PAL.F2;
    s.drawAscii(
      ox,
      24,
      [
        '......KKKK......',
        '....KKNNNNKK....',
        '...KNNnnnnNMK...',
        '..KNnnmmmmnnMK..',
        '..KMnmGGGGmnMK..',
        '.KMnmGYYYYGmnMK.',
        '.KMnmGYWWYGmnMK.',
        '.KMnmGYYYYGmnMK.',
        '.KMnmGGGGGGmnMK.',
        '.KMMmmmmmmmmMMK.',
        '..KMMmmmmmmMMK..',
        '..KmmGGGGmmMMK..',
        '...KKmmmmmmKK...',
        '....KKKKKKKK....'
      ],
      {
        K: PAL.K,
        N: PAL.M3,
        n: PAL.M2,
        M: PAL.M1,
        m: PAL.M0,
        G: PAL.F1,
        Y: core,
        W: PAL.WH
      }
    );
  }

  // Ancient Relic Stone opened (16x20 at x=144, y=24)
  s.drawAscii(144, 24, [
    '................',
    '......KKKK......',
    '....KKnnnnKK....',
    '...KnnMMMMmnK...',
    '..KnMMmmmmMMmK..',
    '..KMMmGLLGmMMK..',
    '..KMMmGGGGmMMK..',
    '..KmmmMMMMmmmK..',
    '..KmmmmmmmmmmK..',
    '...KKmmmmmmKK...',
    '....KKKKKKKK....'
  ]);

  return s;
}

interface ChibiPaletteSpec {
  id: 'hero' | 'npc_professor' | 'npc_scout' | 'npc_architect' | 'npc_elder';
  hair: RGBA;
  hairMid: RGBA;
  hairDark: RGBA;
  hairHi: RGBA;
  tunic: RGBA;
  tunicDk: RGBA;
  tunicHi: RGBA;
  scarf: RGBA;
  scarfDk: RGBA;
  boots: RGBA;
  bootsHi: RGBA;
}

class ChibiFrameCanvas {
  private readonly w = 32;
  private readonly h = 32;
  private readonly buf: Array<RGBA | null> = new Array(32 * 32).fill(null);

  pset(x: number, y: number, c: RGBA): void {
    const ix = Math.round(x);
    const iy = Math.round(y);
    if (ix < 1 || iy < 1 || ix >= this.w - 1 || iy >= this.h - 1) return;
    this.buf[iy * this.w + ix] = c;
  }

  ellipse(cx: number, cy: number, rx: number, ry: number, c: RGBA): void {
    const x0 = Math.floor(cx - rx);
    const x1 = Math.ceil(cx + rx);
    const y0 = Math.floor(cy - ry);
    const y1 = Math.ceil(cy + ry);
    for (let y = y0; y <= y1; y++) {
      for (let x = x0; x <= x1; x++) {
        const nx = (x - cx) / Math.max(0.5, rx);
        const ny = (y - cy) / Math.max(0.5, ry);
        if (nx * nx + ny * ny <= 1.0) {
          this.pset(x, y, c);
        }
      }
    }
  }

  rect(x: number, y: number, w: number, h: number, c: RGBA): void {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        this.pset(px, py, c);
      }
    }
  }

  blitOutlined(target: PixelSurface, ox: number, oy: number, outline: RGBA): void {
    // Pass 1: 4-neighbor auto-outline around organic silhouette
    for (let y = 1; y < this.h - 1; y++) {
      for (let x = 1; x < this.w - 1; x++) {
        if (this.buf[y * this.w + x] !== null) continue;
        const hasNeighbor =
          this.buf[(y - 1) * this.w + x] !== null ||
          this.buf[(y + 1) * this.w + x] !== null ||
          this.buf[y * this.w + (x - 1)] !== null ||
          this.buf[y * this.w + (x + 1)] !== null;
        if (hasNeighbor) {
          target.pset(ox + x, oy + y, outline);
        }
      }
    }
    // Pass 2: inner shaded pixels
    for (let y = 0; y < this.h; y++) {
      for (let x = 0; x < this.w; x++) {
        const c = this.buf[y * this.w + x];
        if (c) target.pset(ox + x, oy + y, c);
      }
    }
  }
}

function paintChibiHeroicFrame(
  s: PixelSurface,
  ox: number,
  oy: number,
  dir: 'down' | 'up' | 'left' | 'right',
  pose: { bobY: number; legL: number; legR: number; armL: number; armR: number; breathe: number; blink: boolean; jump: boolean; capeFlutter: number },
  spec: ChibiPaletteSpec
): void {
  const f = new ChibiFrameCanvas();
  const cx = 16;
  const footY = 28 + (pose.jump ? -2 : 0);
  const bodyY = 19 + pose.bobY + pose.breathe + (pose.jump ? -2 : 0);
  const headY = 11 + pose.bobY + (pose.jump ? -2 : 0);

  // 1. Back Accessories (sticking cleanly out of silhouette just like Tiny RPG Soldier!)
  if (spec.id === 'hero') {
    // Explorer leather backpack + glowing Aether Orb clipped on side
    const packX = dir === 'left' ? cx + 4 : dir === 'right' ? cx - 6 : dir === 'up' ? cx : cx - 4;
    const packW = dir === 'up' ? 5.2 : 3.4;
    f.ellipse(packX, bodyY + 1, packW, 4.4, PAL.O1);
    f.ellipse(packX, bodyY - 0.5, packW - 0.7, 2.2, PAL.O2);
    // Glowing cyan Aether Orb charm on backpack
    const orbX = dir === 'up' ? cx + 3 : dir === 'left' ? packX + 2 : packX - 2;
    f.ellipse(orbX, bodyY + 2, 2.0, 2.0, PAL.CY);
    f.pset(orbX, bodyY + 1, PAL.WH);
  } else if (spec.id === 'npc_scout') {
    // Diagonal ranger quiver / map tube behind shoulder
    const qx = dir === 'left' ? cx + 5 : cx - 5;
    f.rect(qx - 1, headY + 2, 3, 9, PAL.O1);
    f.rect(qx - 1, headY + 1, 3, 2, PAL.F2); // brass rim & feather/map top
    f.pset(qx, headY, PAL.C2);
  } else if (spec.id === 'npc_architect') {
    // Parchment blueprint roll sticking diagonally above shoulder
    const rx = dir === 'left' ? cx + 5 : cx - 5;
    f.rect(rx - 1, headY + 1, 3, 8, PAL.C1);
    f.rect(rx - 1, headY + 4, 3, 2, PAL.R1); // red ribbon tie
    f.pset(rx, headY + 1, PAL.WH);
  } else if (spec.id === 'npc_professor' && dir !== 'up') {
    // Crystal Aether staff held on side
    const sx = dir === 'left' ? cx - 6 : cx + 6;
    f.rect(sx, headY + 1, 2, 17, PAL.O2);
    f.ellipse(sx + 0.5, headY + 1, 2.4, 2.4, PAL.CY);
    f.pset(sx, headY, PAL.WH);
  } else if (spec.id === 'npc_elder' && dir !== 'up') {
    // Lantern staff held gently
    const sx = dir === 'left' ? cx - 6 : cx + 6;
    f.rect(sx, headY + 2, 2, 16, PAL.O1);
    f.rect(sx - 1, headY + 1, 3, 3, PAL.F2);
    f.pset(sx, headY + 2, PAL.WH);
  }

  // Flowing back scarf/cape tail
  if (dir === 'up' || dir === 'left' || dir === 'right') {
    const tailX = dir === 'left' ? cx + 5 + pose.capeFlutter : dir === 'right' ? cx - 5 - pose.capeFlutter : cx + pose.capeFlutter;
    f.ellipse(tailX, bodyY + 1, 2.5, 3.0, spec.scarfDk);
    f.ellipse(tailX, bodyY, 2.0, 2.2, spec.scarf);
  }

  // 2. Legs & Rounded Chibi Boots (connected cleanly to torso)
  if (dir === 'left' || dir === 'right') {
    const stepFront = pose.legL;
    const stepBack = pose.legR;
    const bx = cx + (dir === 'right' ? stepBack : -stepBack);
    const fx = cx + (dir === 'right' ? stepFront : -stepFront);
    f.rect(bx - 1, bodyY + 3, 3, 4, PAL.M0);
    f.rect(fx - 1, bodyY + 3, 3, 4, PAL.M1);
    f.ellipse(bx, footY - 1.5 + Math.min(0, -Math.abs(stepBack)), 2.4, 1.9, spec.boots);
    f.ellipse(fx, footY - 1.2, 2.6, 2.0, spec.bootsHi);
  } else {
    f.rect(cx - 4, bodyY + 3, 3, 4 + Math.max(0, pose.legL), PAL.M0);
    f.rect(cx + 1, bodyY + 3, 3, 4 + Math.max(0, pose.legR), PAL.M0);
    f.ellipse(cx - 2.4, footY - 1.4 + pose.legL, 2.2, 1.9, spec.boots);
    f.ellipse(cx + 2.4, footY - 1.4 + pose.legR, 2.2, 1.9, spec.boots);
    f.pset(cx - 3, footY - 2 + pose.legL, spec.bootsHi);
    f.pset(cx + 2, footY - 2 + pose.legR, spec.bootsHi);
  }

  // 3. Tunic / Coat / Cloak Body (chibi heroic rounded torso)
  const torsoRx = dir === 'left' || dir === 'right' ? 4.3 : 5.2;
  f.ellipse(cx, bodyY + 1, torsoRx, 4.6, spec.tunicDk);
  f.ellipse(cx, bodyY, torsoRx - 0.3, 4.0, spec.tunic);
  f.ellipse(cx - (dir === 'right' ? -1 : 1), bodyY - 1, torsoRx - 1.6, 2.2, spec.tunicHi);

  // Leather belt & gold buckle
  if (dir !== 'up') {
    f.rect(cx - Math.floor(torsoRx - 1), bodyY + 2, Math.floor((torsoRx - 1) * 2), 2, PAL.O0);
    f.rect(cx - 1, bodyY + 2, 2, 2, PAL.F2);
  }

  // Architect leather apron accent
  if (spec.id === 'npc_architect' && dir !== 'up') {
    f.rect(cx - 2, bodyY + 1, 4, 4, PAL.O2);
    f.rect(cx - 2, bodyY + 4, 4, 1, PAL.O1);
  }

  // 4. Arms & Hands (lively swing + jump raise)
  if (dir === 'down' || dir === 'up') {
    const lArmY = pose.jump ? bodyY - 4 : bodyY + pose.armL;
    const rArmY = pose.jump ? bodyY - 4 : bodyY + pose.armR;
    f.ellipse(cx - 5.2, lArmY, 1.9, 2.6, spec.tunicDk);
    f.ellipse(cx + 5.2, rArmY, 1.9, 2.6, spec.tunicDk);
    f.pset(cx - 5.5, lArmY + (pose.jump ? -1 : 2), PAL.SK);
    f.pset(cx + 5.5, rArmY + (pose.jump ? -1 : 2), PAL.SK);
  } else {
    const armShift = pose.jump ? -3 : pose.armL;
    f.ellipse(cx + (dir === 'right' ? 1 : -1), bodyY + armShift, 2.2, 2.5, spec.tunicHi);
    f.pset(cx + (dir === 'right' ? 2 : -2), bodyY + armShift + 2, PAL.SK);
  }

  // 5. Cozy Scarf / Collar Wrap
  f.ellipse(cx, bodyY - 3.6, torsoRx - 0.2, 2.0, spec.scarfDk);
  f.ellipse(cx, bodyY - 4.0, torsoRx - 0.6, 1.6, spec.scarf);
  if (dir === 'down') {
    // Small hanging scarf knot
    f.rect(cx + 1, bodyY - 3, 2, 3 + Math.max(0, pose.capeFlutter), spec.scarf);
  }

  // 6. Rounded Chibi Head + Soft Blush + Eyes with Specular Shine
  const headRx = dir === 'left' || dir === 'right' ? 5.6 : 6.2;
  f.ellipse(cx, headY + 0.5, headRx, 5.4, PAL.SD);
  f.ellipse(cx, headY, headRx - 0.2, 5.0, PAL.SK);

  if (dir === 'down') {
    // Rosy cheek accent
    f.pset(cx - 4, headY + 2, PAL.PK);
    f.pset(cx + 4, headY + 2, PAL.PK);
    if (pose.blink) {
      f.rect(cx - 3, headY + 1, 2, 1, PAL.K);
      f.rect(cx + 2, headY + 1, 2, 1, PAL.K);
    } else {
      // 2px tall bright anime-pixel eyes with tiny highlight
      f.rect(cx - 3, headY, 2, 3, PAL.K);
      f.rect(cx + 2, headY, 2, 3, PAL.K);
      f.pset(cx - 3, headY, PAL.WH);
      f.pset(cx + 2, headY, PAL.WH);
    }
    if (spec.id === 'npc_professor') {
      // Subtle round professor spectacles
      f.pset(cx - 4, headY + 1, PAL.CY);
      f.pset(cx + 4, headY + 1, PAL.CY);
      f.rect(cx - 1, headY + 1, 2, 1, PAL.M2);
    }
  } else if (dir === 'left' || dir === 'right') {
    const eyeX = dir === 'left' ? cx - 3 : cx + 2;
    const cheekX = dir === 'left' ? cx - 2 : cx + 1;
    f.pset(cheekX, headY + 2, PAL.PK);
    if (pose.blink) {
      f.rect(eyeX, headY + 1, 2, 1, PAL.K);
    } else {
      f.rect(eyeX, headY, 2, 3, PAL.K);
      f.pset(eyeX, headY, PAL.WH);
    }
  }

  // 7. Layered Hair / Hood / Goggles (4-step shading with Tiny RPG specular crown highlight!)
  if (dir === 'up') {
    // Full rounded hair / hood back
    f.ellipse(cx, headY - 1, headRx + 0.4, 5.4, spec.hairDark);
    f.ellipse(cx, headY - 1.8, headRx, 4.6, spec.hairMid);
    f.ellipse(cx - 1, headY - 3.2, headRx - 1.8, 2.4, spec.hair);
    f.rect(cx - 2, headY - 5, 4, 1, spec.hairHi);
  } else {
    // Crown & bangs framing rounded face
    f.ellipse(cx, headY - 3.0, headRx + 0.3, 3.2, spec.hairDark);
    f.ellipse(cx, headY - 3.4, headRx, 2.7, spec.hairMid);
    f.ellipse(cx - 1, headY - 4.0, headRx - 1.6, 1.8, spec.hair);
    f.rect(cx - 2, headY - 5, 3, 1, spec.hairHi);

    if (dir === 'down') {
      // Side hair locks framing cheeks + stylized bangs
      f.rect(cx - 6, headY - 3, 2, 5, spec.hairDark);
      f.rect(cx + 5, headY - 3, 2, 5, spec.hairDark);
      f.pset(cx - 4, headY - 2, spec.hairMid);
      f.pset(cx + 4, headY - 2, spec.hairMid);
      f.rect(cx - 2, headY - 2, 3, 1, spec.hair);
    } else if (dir === 'left') {
      f.ellipse(cx + 2.4, headY - 0.8, 3.4, 4.2, spec.hairDark);
      f.ellipse(cx + 1.8, headY - 1.4, 2.8, 3.4, spec.hairMid);
    } else {
      f.ellipse(cx - 2.4, headY - 0.8, 3.4, 4.2, spec.hairDark);
      f.ellipse(cx - 1.8, headY - 1.4, 2.8, 3.4, spec.hairMid);
    }

    // Heroic ahoge / tuft or Professor bun or Architect brass goggles!
    if (spec.id === 'hero') {
      f.rect(cx - 1 + pose.capeFlutter, headY - 7, 3, 2, spec.hair);
      f.pset(cx + pose.capeFlutter, headY - 7, spec.hairHi);
    } else if (spec.id === 'npc_professor') {
      f.ellipse(cx, headY - 6.5, 2.5, 1.6, spec.hairMid);
      f.pset(cx, headY - 7, spec.hairHi);
    } else if (spec.id === 'npc_architect') {
      // Brass workshop goggles on forehead
      f.rect(cx - 4, headY - 4, 8, 2, PAL.F1);
      f.pset(cx - 3, headY - 4, PAL.CY);
      f.pset(cx + 2, headY - 4, PAL.CY);
      f.pset(cx - 3, headY - 5, PAL.WH);
      f.pset(cx + 2, headY - 5, PAL.WH);
    } else if (spec.id === 'npc_scout') {
      // Pointed ranger hood tip
      f.rect(cx - 2, headY - 7, 4, 2, spec.hairMid);
      f.pset(cx, headY - 8, spec.hair);
    }
  }

  f.blitOutlined(s, ox, oy, PAL.K);
}

function generateCharactersSheet(): PixelSurface {
  // 704x192 sheet: 5 rows x 22 cols of 32x32 Chibi-Heroic characters (y=0..159),
  // plus Meadow Slime (y=160) & Bloom Bud (y=176) below with zero overlap.
  const s = new PixelSurface(704, 192);
  const chars: ChibiPaletteSpec[] = [
    {
      id: 'hero',
      hair: PAL.O2,
      hairMid: PAL.O1,
      hairDark: PAL.O0,
      hairHi: PAL.O3,
      tunic: PAL.L1,
      tunicDk: PAL.L0,
      tunicHi: PAL.L2,
      scarf: PAL.R2,
      scarfDk: PAL.R0,
      boots: PAL.O0,
      bootsHi: PAL.O2
    },
    {
      id: 'npc_professor',
      hair: PAL.WH,
      hairMid: PAL.C2,
      hairDark: PAL.C0,
      hairHi: PAL.WH,
      tunic: PAL.C2,
      tunicDk: PAL.M2,
      tunicHi: PAL.WH,
      scarf: PAL.CY,
      scarfDk: PAL.W0,
      boots: PAL.M0,
      bootsHi: PAL.M2
    },
    {
      id: 'npc_scout',
      hair: PAL.P2,
      hairMid: PAL.P1,
      hairDark: PAL.P0,
      hairHi: PAL.P3,
      tunic: PAL.G2,
      tunicDk: PAL.P0,
      tunicHi: PAL.G3,
      scarf: PAL.F2,
      scarfDk: PAL.F0,
      boots: PAL.O0,
      bootsHi: PAL.O1
    },
    {
      id: 'npc_architect',
      hair: PAL.F1,
      hairMid: PAL.R2,
      hairDark: PAL.R0,
      hairHi: PAL.F2,
      tunic: PAL.R1,
      tunicDk: PAL.R0,
      tunicHi: PAL.R2,
      scarf: PAL.C1,
      scarfDk: PAL.C0,
      boots: PAL.O0,
      bootsHi: PAL.O2
    },
    {
      id: 'npc_elder',
      hair: PAL.A2,
      hairMid: PAL.A1,
      hairDark: PAL.A0,
      hairHi: PAL.A3,
      tunic: PAL.A1,
      tunicDk: PAL.A0,
      tunicHi: PAL.A2,
      scarf: PAL.PK,
      scarfDk: PAL.R1,
      boots: PAL.B0,
      bootsHi: PAL.B2
    }
  ];

  const idlePoses = [
    { bobY: 0, legL: 0, legR: 0, armL: 0, armR: 0, breathe: 0, blink: false, jump: false, capeFlutter: 0 },
    { bobY: 0, legL: 0, legR: 0, armL: 0, armR: 0, breathe: -1, blink: false, jump: false, capeFlutter: 1 },
    { bobY: 1, legL: 0, legR: 0, armL: 1, armR: 1, breathe: 0, blink: false, jump: false, capeFlutter: 1 },
    { bobY: 0, legL: 0, legR: 0, armL: 0, armR: 0, breathe: 0, blink: false, jump: false, capeFlutter: 0 }
  ];

  const walkPoses = [
    { bobY: 0, legL: 0, legR: 0, armL: 0, armR: 0, breathe: 0, blink: false, jump: false, capeFlutter: 0 },
    { bobY: -1, legL: 1, legR: -1, armL: -1, armR: 1, breathe: 0, blink: false, jump: false, capeFlutter: 1 },
    { bobY: 0, legL: 0, legR: 0, armL: 0, armR: 0, breathe: 0, blink: false, jump: false, capeFlutter: 1 },
    { bobY: -1, legL: -1, legR: 1, armL: 1, armR: -1, breathe: 0, blink: false, jump: false, capeFlutter: 0 }
  ];

  const dirs: Array<'down' | 'up' | 'left' | 'right'> = ['down', 'up', 'left', 'right'];

  for (let row = 0; row < chars.length; row++) {
    const oy = row * 32;
    const spec = chars[row];

    // Cols 0..3: Idle breathing (4 frames)
    for (let f = 0; f < 4; f++) {
      paintChibiHeroicFrame(s, f * 32, oy, 'down', idlePoses[f], spec);
    }

    // Cols 4..19: Walk 4 directions x 4 frames
    for (let d = 0; d < dirs.length; d++) {
      for (let f = 0; f < 4; f++) {
        const col = 4 + d * 4 + f;
        paintChibiHeroicFrame(s, col * 32, oy, dirs[d], walkPoses[f], spec);
      }
    }

    // Col 20: Blink down
    paintChibiHeroicFrame(
      s,
      20 * 32,
      oy,
      'down',
      { bobY: 0, legL: 0, legR: 0, armL: 0, armR: 0, breathe: 0, blink: true, jump: false, capeFlutter: 0 },
      spec
    );

    // Col 21: Jump / Heroic leap pose
    paintChibiHeroicFrame(
      s,
      21 * 32,
      oy,
      'down',
      { bobY: 0, legL: -1, legR: -1, armL: -3, armR: -3, breathe: 0, blink: false, jump: true, capeFlutter: 1 },
      spec
    );
  }

  // Meadow Slime (2 color variants x 4 hop frames at y=160)
  const slimeSprite = [
    '................',
    '................',
    '................',
    '.....KKKKKK.....',
    '...KKzzzzzzKK...',
    '..KzzSSSSSSzzK..',
    '.KzSSzSSSSSSsSK.',
    '.KzSWSSKSSKSSsK.',
    '.KSSSSSKSSKSSsK.',
    '.KSSSSSSSSSSssK.',
    '.KsSSSSSSSSsssK.',
    '..KssssssssssK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................'
  ];
  const slimeSquish = [
    '................',
    '................',
    '................',
    '................',
    '................',
    '....KKKKKKKK....',
    '..KKzzzzzzzzKK..',
    '.KzSSWSSKSSKssK.',
    '.KSSSSSSKSSKssK.',
    '.KSSSSSSSSSsssK.',
    '.KsSSSSSSSSsssK.',
    '..KssssssssssK..',
    '...KKKKKKKKKK...',
    '................',
    '................',
    '................'
  ];

  for (let variant = 0; variant < 2; variant++) {
    const overrides: Record<string, RGBA> | undefined =
      variant === 1 ? { z: PAL.T2, S: PAL.T1, s: PAL.T0 } : undefined;
    for (let f = 0; f < 4; f++) {
      const ox = variant * 64 + f * 16;
      const frameRows = f === 1 || f === 3 ? slimeSquish : slimeSprite;
      const dy = f === 2 ? -1 : 0;
      s.drawAscii(ox, 160 + dy, frameRows, overrides);
    }
  }

  // Bloom Bud critter (orange petaled flower monster with dark star center, matching reference image! y=176)
  const bloomRowsA = [
    '................',
    '....KKKKKKKK....',
    '..KKrrrrrrrrKK..',
    '.KrrEEEEEEEErrK.',
    '.KrEEKKKKEEeeEK.',
    '.KrEKrKKrKEeeEK.',
    '.KrEKKKKKKEeeEK.',
    '..KrEKKKKKEeeK..',
    '..KrrKKKKKrrKK..',
    '...KKeeeeeKK....',
    '..KGGKKKKKGGK...',
    '.KGPPKKKKKPPGK..',
    '..KK..KKK..KK...',
    '................',
    '................',
    '................'
  ];
  const bloomRowsB = [
    '................',
    '................',
    '....KKKKKKKK....',
    '..KKrrrrrrrrKK..',
    '.KrrEEEEEEEErrK.',
    '.KrEEKKKKEEeeEK.',
    '.KrEKKKKKKEeeEK.',
    '.KrEKKKKKKEeeEK.',
    '..KrEEKKKEeeKK..',
    '..KGGeeeeeGGK...',
    '.KGPPKKKKKPPGK..',
    '..KK..KKK..KK...',
    '................',
    '................',
    '................',
    '................'
  ];
  for (let f = 0; f < 4; f++) {
    s.drawAscii(f * 16, 176, f % 2 === 1 ? bloomRowsB : bloomRowsA);
  }

  return s;
}

function generateVfxAndIcons(): PixelSurface {
  // 128x64 sheet (16x16 per icon)
  const s = new PixelSurface(128, 64);

  // 0: Aether Orb
  s.drawAscii(0, 0, [
    '................',
    '.....KKKKKK.....',
    '...KKCCCCCCKK...',
    '..KCCWWWWCCCCK..',
    '.KCWWCCCCCCwCCK.',
    '.KCCCCCCCCwwCCK.',
    '.KCwCCCCwwwwCCK.',
    '.KCCCCCCCCCCCCK.',
    '.KdwwwwwwwwwwdK.',
    '..KddddddddddK..',
    '...KKddddddKK...',
    '.....KKKKKK.....'
  ]);

  // 1: Dew Potion
  s.borderRect(21, 2, 6, 3, PAL.O2, PAL.K);
  s.borderRect(19, 5, 10, 9, PAL.S1, PAL.K);
  s.rect(21, 7, 3, 4, PAL.S2);

  // 2: Honey Berry
  s.borderRect(35, 4, 10, 9, PAL.F2, PAL.K);
  s.rect(37, 6, 4, 3, PAL.F3);
  s.rect(38, 2, 4, 2, PAL.P3);

  // 3: Ember Charm
  s.borderRect(51, 4, 10, 9, PAL.R2, PAL.K);
  s.rect(54, 6, 4, 5, PAL.F2);

  // 4: Gold Coin
  s.drawAscii(64, 0, [
    '................',
    '.....KKKKKK.....',
    '...KKYYYYYYKK...',
    '..KYYyWWWWyYYK..',
    '.KYYyYYYYYYyYYK.',
    '.KYYyYYFFYYyYYK.',
    '.KYYyYYFFYYyYYK.',
    '.KYYyYYYYYYyYYK.',
    '..KYYFFFFFFYYK..',
    '...KKFFFFFFKK...',
    '.....KKKKKK.....'
  ]);

  // 5: Ember, 6: Firefly, 7: Petal
  s.rect(86, 6, 3, 3, PAL.F2);
  s.pset(87, 7, PAL.F3);

  s.rect(102, 6, 4, 4, PAL.F3);
  s.pset(103, 7, PAL.WH);

  s.rect(118, 6, 3, 2, PAL.PK);
  s.pset(120, 7, PAL.C2);

  return s;
}

interface CreatureSpriteBlueprint {
  id: string;
  silhouette: 'fox' | 'drake' | 'cat' | 'bird' | 'rabbit' | 'bug' | 'shroom' | 'crab' | 'jelly' | 'mole' | 'stag' | 'phoenix';
  primary: RGBA;
  secondary: RGBA;
  shadow: RGBA;
  accent: RGBA;
  evolved: boolean;
}

const CREATURE_BLUEPRINTS: CreatureSpriteBlueprint[] = [
  { id: 'pyrokit', silhouette: 'fox', primary: PAL.F1, secondary: PAL.F2, shadow: PAL.R0, accent: PAL.WH, evolved: false },
  { id: 'flarevulp', silhouette: 'fox', primary: PAL.R2, secondary: PAL.F3, shadow: PAL.R0, accent: PAL.CY, evolved: true },
  { id: 'aquafin', silhouette: 'drake', primary: PAL.W1, secondary: PAL.W2, shadow: PAL.W0, accent: PAL.F3, evolved: false },
  { id: 'tidaldrake', silhouette: 'drake', primary: PAL.L1, secondary: PAL.CY, shadow: PAL.L0, accent: PAL.F2, evolved: true },
  { id: 'verdapaw', silhouette: 'cat', primary: PAL.S1, secondary: PAL.S2, shadow: PAL.S0, accent: PAL.PK, evolved: false },
  { id: 'florapanther', silhouette: 'cat', primary: PAL.P2, secondary: PAL.P4, shadow: PAL.P0, accent: PAL.F2, evolved: true },
  { id: 'breezeling', silhouette: 'bird', primary: PAL.G3, secondary: PAL.C2, shadow: PAL.P1, accent: PAL.F2, evolved: false },
  { id: 'galewing', silhouette: 'bird', primary: PAL.T1, secondary: PAL.WH, shadow: PAL.P0, accent: PAL.CY, evolved: true },
  { id: 'mossbun', silhouette: 'rabbit', primary: PAL.G2, secondary: PAL.G4, shadow: PAL.P0, accent: PAL.PK, evolved: false },
  { id: 'briarhare', silhouette: 'rabbit', primary: PAL.B2, secondary: PAL.G3, shadow: PAL.B0, accent: PAL.F2, evolved: true },
  { id: 'sparkmite', silhouette: 'bug', primary: PAL.F2, secondary: PAL.F3, shadow: PAL.O1, accent: PAL.CY, evolved: false },
  { id: 'lumivolt', silhouette: 'bug', primary: PAL.F2, secondary: PAL.WH, shadow: PAL.F0, accent: PAL.CY, evolved: true },
  { id: 'sporecap', silhouette: 'shroom', primary: PAL.C1, secondary: PAL.R2, shadow: PAL.C0, accent: PAL.F3, evolved: false },
  { id: 'mycelord', silhouette: 'shroom', primary: PAL.P2, secondary: PAL.A2, shadow: PAL.P0, accent: PAL.CY, evolved: true },
  { id: 'pebblecrab', silhouette: 'crab', primary: PAL.M1, secondary: PAL.W2, shadow: PAL.M0, accent: PAL.F2, evolved: false },
  { id: 'reefguard', silhouette: 'crab', primary: PAL.R2, secondary: PAL.CY, shadow: PAL.B0, accent: PAL.F3, evolved: true },
  { id: 'mistjelly', silhouette: 'jelly', primary: PAL.W2, secondary: PAL.WH, shadow: PAL.W0, accent: PAL.PK, evolved: false },
  { id: 'abyssora', silhouette: 'jelly', primary: PAL.L1, secondary: PAL.CY, shadow: PAL.L0, accent: PAL.F3, evolved: true },
  { id: 'embermole', silhouette: 'mole', primary: PAL.O1, secondary: PAL.F1, shadow: PAL.O0, accent: PAL.C2, evolved: false },
  { id: 'magmaclaw', silhouette: 'mole', primary: PAL.B1, secondary: PAL.F2, shadow: PAL.B0, accent: PAL.WH, evolved: true },
  { id: 'voltlynx', silhouette: 'cat', primary: PAL.F2, secondary: PAL.F3, shadow: PAL.O1, accent: PAL.CY, evolved: false },
  { id: 'thunderfang', silhouette: 'fox', primary: PAL.F1, secondary: PAL.F3, shadow: PAL.B0, accent: PAL.CY, evolved: true },
  { id: 'crystag', silhouette: 'stag', primary: PAL.C2, secondary: PAL.CY, shadow: PAL.M1, accent: PAL.F3, evolved: true },
  { id: 'aetherion', silhouette: 'phoenix', primary: PAL.F2, secondary: PAL.CY, shadow: PAL.L0, accent: PAL.WH, evolved: true }
];

function paintCreatureFrame(
  s: PixelSurface,
  ox: number,
  oy: number,
  bp: CreatureSpriteBlueprint,
  frameIdx: 0 | 1
): void {
  const c = new ChibiFrameCanvas();
  const hop = frameIdx === 1 ? -1 : 0;
  const cx = 16;
  const baseY = 24 + hop;
  const scale = bp.evolved ? 1.16 : 0.96;

  if (bp.silhouette === 'fox' || bp.silhouette === 'cat') {
    // Fluffy tail
    c.ellipse(cx + 6, baseY - 4 - frameIdx, 4.2 * scale, 3.0 * scale, bp.secondary);
    c.pset(cx + 8, baseY - 5 - frameIdx, bp.accent);
    // Body + paws
    c.ellipse(cx, baseY - 2, 5.2 * scale, 4.2 * scale, bp.shadow);
    c.ellipse(cx, baseY - 3, 4.8 * scale, 3.6 * scale, bp.primary);
    c.ellipse(cx - 3, baseY + 2, 1.8, 1.8, bp.shadow);
    c.ellipse(cx + 3, baseY + 2, 1.8, 1.8, bp.shadow);
    // Head & pointed ears
    c.ellipse(cx - 4, baseY - 12, 2.2 * scale, 3.4 * scale, bp.primary);
    c.ellipse(cx + 4, baseY - 12, 2.2 * scale, 3.4 * scale, bp.primary);
    c.pset(cx - 4, baseY - 13, bp.secondary);
    c.pset(cx + 4, baseY - 13, bp.secondary);
    c.ellipse(cx, baseY - 8, 5.4 * scale, 4.4 * scale, bp.primary);
    c.ellipse(cx - 1, baseY - 9, 3.6 * scale, 2.4 * scale, bp.secondary);
    if (bp.evolved) {
      c.ellipse(cx, baseY - 4, 4.6, 2.2, bp.accent);
    }
    // Eyes
    c.rect(cx - 3, baseY - 8, 2, 2, PAL.K);
    c.rect(cx + 2, baseY - 8, 2, 2, PAL.K);
    c.pset(cx - 3, baseY - 8, PAL.WH);
    c.pset(cx + 2, baseY - 8, PAL.WH);
  } else if (bp.silhouette === 'drake' || bp.silhouette === 'mole') {
    c.ellipse(cx + 6, baseY - 2, 3.8, 2.6, bp.shadow);
    c.ellipse(cx, baseY - 4, 5.5 * scale, 4.8 * scale, bp.primary);
    c.ellipse(cx, baseY - 3, 3.4 * scale, 2.8 * scale, bp.secondary);
    c.ellipse(cx - 1, baseY - 10, 5.0 * scale, 4.4 * scale, bp.primary);
    // Fin / horn crest
    c.rect(cx - 1, baseY - 16, 3, 4, bp.accent);
    c.ellipse(cx - 3, baseY + 2, 2.1, 1.8, bp.shadow);
    c.ellipse(cx + 3, baseY + 2, 2.1, 1.8, bp.shadow);
    c.rect(cx - 3, baseY - 10, 2, 2, PAL.K);
    c.rect(cx + 1, baseY - 10, 2, 2, PAL.K);
    c.pset(cx - 3, baseY - 10, PAL.WH);
    c.pset(cx + 1, baseY - 10, PAL.WH);
  } else if (bp.silhouette === 'bird' || bp.silhouette === 'phoenix') {
    // Spread wings
    const wingY = baseY - 6 + (frameIdx === 1 ? -2 : 1);
    c.ellipse(cx - 7, wingY, 4.4 * scale, 2.6 * scale, bp.secondary);
    c.ellipse(cx + 7, wingY, 4.4 * scale, 2.6 * scale, bp.secondary);
    if (bp.silhouette === 'phoenix') {
      c.ellipse(cx, baseY + 2, 4.2, 3.4, bp.accent);
    }
    c.ellipse(cx, baseY - 5, 5.2 * scale, 5.6 * scale, bp.primary);
    c.ellipse(cx, baseY - 11, 4.4 * scale, 4.0 * scale, bp.primary);
    c.ellipse(cx, baseY - 15, 2.4 * scale, 2.2 * scale, bp.accent);
    // Beak & eyes
    c.rect(cx - 1, baseY - 9, 2, 2, PAL.F2);
    c.rect(cx - 3, baseY - 11, 2, 2, PAL.K);
    c.rect(cx + 2, baseY - 11, 2, 2, PAL.K);
    c.pset(cx - 3, baseY - 11, PAL.WH);
    c.pset(cx + 2, baseY - 11, PAL.WH);
  } else if (bp.silhouette === 'rabbit' || bp.silhouette === 'stag') {
    // Tall ears or crystal antlers
    if (bp.silhouette === 'stag') {
      c.rect(cx - 6, baseY - 18, 2, 6, bp.accent);
      c.rect(cx - 8, baseY - 17, 3, 2, bp.accent);
      c.rect(cx + 4, baseY - 18, 2, 6, bp.accent);
      c.rect(cx + 5, baseY - 17, 3, 2, bp.accent);
    } else {
      c.ellipse(cx - 3, baseY - 14, 1.8 * scale, 4.2 * scale, bp.primary);
      c.ellipse(cx + 3, baseY - 14, 1.8 * scale, 4.2 * scale, bp.primary);
      c.pset(cx - 3, baseY - 14, bp.accent);
      c.pset(cx + 3, baseY - 14, bp.accent);
    }
    c.ellipse(cx, baseY - 3, 5.4 * scale, 4.6 * scale, bp.shadow);
    c.ellipse(cx, baseY - 4, 4.8 * scale, 4.0 * scale, bp.primary);
    c.ellipse(cx, baseY - 8, 4.8 * scale, 4.0 * scale, bp.secondary);
    c.rect(cx - 3, baseY - 9, 2, 2, PAL.K);
    c.rect(cx + 2, baseY - 9, 2, 2, PAL.K);
    c.pset(cx - 3, baseY - 9, PAL.WH);
    c.pset(cx + 2, baseY - 9, PAL.WH);
  } else if (bp.silhouette === 'bug' || bp.silhouette === 'jelly') {
    // Glowing wings / float dome
    c.ellipse(cx - 6, baseY - 8 - frameIdx, 3.6 * scale, 2.4 * scale, bp.accent);
    c.ellipse(cx + 6, baseY - 8 - frameIdx, 3.6 * scale, 2.4 * scale, bp.accent);
    c.ellipse(cx, baseY - 6, 5.8 * scale, 5.4 * scale, bp.primary);
    c.ellipse(cx - 1, baseY - 8, 3.8 * scale, 3.0 * scale, bp.secondary);
    if (bp.silhouette === 'jelly') {
      c.rect(cx - 4, baseY, 2, 4, bp.secondary);
      c.rect(cx - 1, baseY, 2, 5, bp.accent);
      c.rect(cx + 2, baseY, 2, 4, bp.secondary);
    }
    c.rect(cx - 3, baseY - 6, 2, 2, PAL.K);
    c.rect(cx + 2, baseY - 6, 2, 2, PAL.K);
    c.pset(cx - 3, baseY - 6, PAL.WH);
    c.pset(cx + 2, baseY - 6, PAL.WH);
  } else if (bp.silhouette === 'shroom') {
    // Stem & spotted glowing cap
    c.ellipse(cx, baseY - 2, 4.2 * scale, 4.2 * scale, bp.primary);
    c.ellipse(cx, baseY - 9, 7.2 * scale, 4.8 * scale, bp.secondary);
    c.ellipse(cx - 3, baseY - 10, 1.6, 1.6, bp.accent);
    c.ellipse(cx + 3, baseY - 9, 1.4, 1.4, bp.accent);
    c.rect(cx - 2, baseY - 3, 2, 2, PAL.K);
    c.rect(cx + 1, baseY - 3, 2, 2, PAL.K);
  } else {
    // Crab
    c.ellipse(cx - 7, baseY - 7 - frameIdx, 2.6 * scale, 2.4 * scale, bp.secondary);
    c.ellipse(cx + 7, baseY - 7 - frameIdx, 2.6 * scale, 2.4 * scale, bp.secondary);
    c.ellipse(cx, baseY - 4, 6.4 * scale, 4.6 * scale, bp.primary);
    c.ellipse(cx, baseY - 5, 4.8 * scale, 2.8 * scale, bp.secondary);
    c.rect(cx - 3, baseY - 4, 2, 2, PAL.K);
    c.rect(cx + 2, baseY - 4, 2, 2, PAL.K);
    c.pset(cx - 3, baseY - 4, bp.accent);
    c.pset(cx + 2, baseY - 4, bp.accent);
  }

  c.blitOutlined(s, ox, oy, PAL.K);
}

function generateCreaturesSheet(): PixelSurface {
  // 512x96 sheet: 3 rows x 8 species per row x 2 frames (32x32) = 24 species
  const s = new PixelSurface(512, 96);
  for (let i = 0; i < CREATURE_BLUEPRINTS.length; i++) {
    const bp = CREATURE_BLUEPRINTS[i];
    const row = Math.floor(i / 8);
    const colSpecies = i % 8;
    const ox = colSpecies * 64;
    const oy = row * 32;
    paintCreatureFrame(s, ox, oy, bp, 0);
    paintCreatureFrame(s, ox + 32, oy, bp, 1);
  }
  return s;
}

export function runSpriteGeneration(): void {
  const outDir = path.resolve(process.cwd(), 'public/assets/sprites');
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.join(outDir, 'tileset_overworld.png'), generateTilesetOverworld().toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'objects_interactive.png'), generateInteractiveObjects().toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'characters_sheet.png'), generateCharactersSheet().toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'vfx_and_ui_icons.png'), generateVfxAndIcons().toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'creatures_sheet.png'), generateCreaturesSheet().toPngBuffer());

  const creatureRegions: Record<string, { sheet: string; x: number; y: number; w: number; h: number; frames: number }> = {};
  for (let i = 0; i < CREATURE_BLUEPRINTS.length; i++) {
    const bp = CREATURE_BLUEPRINTS[i];
    creatureRegions[`creature_${bp.id}`] = {
      sheet: 'creatures_sheet.png',
      x: (i % 8) * 64,
      y: Math.floor(i / 8) * 32,
      w: 32,
      h: 32,
      frames: 2
    };
  }

  const atlas = {
    paletteName: 'Aether Verdant Pixel Cozy',
    renderPipeline: 'Dual-Layer Crisp Pixel World (480x270) + HD Warm Lighting (1280x720 x DPR)',
    tileSize: 16,
    generatedAt: '2026-12-15',
    sheets: {
      tileset_overworld: { file: 'tileset_overworld.png', width: 256, height: 256 },
      objects_interactive: { file: 'objects_interactive.png', width: 256, height: 128 },
      characters_sheet: { file: 'characters_sheet.png', width: 704, height: 192 },
      vfx_and_ui_icons: { file: 'vfx_and_ui_icons.png', width: 128, height: 64 },
      creatures_sheet: { file: 'creatures_sheet.png', width: 512, height: 96 }
    },
    regions: {
      grass_variants: { sheet: 'tileset_overworld.png', x: 0, y: 0, w: 16, h: 16, frames: 4 },
      water_autotile_3d: { sheet: 'tileset_overworld.png', x: 64, y: 0, w: 16, h: 16, frames: 4 },
      water_foam: { sheet: 'tileset_overworld.png', x: 128, y: 0, w: 16, h: 16, frames: 4 },
      stone_path: { sheet: 'tileset_overworld.png', x: 192, y: 0, w: 16, h: 16, frames: 1 },
      wood_bridge: { sheet: 'tileset_overworld.png', x: 208, y: 0, w: 16, h: 16, frames: 1 },
      pine_tree: { sheet: 'tileset_overworld.png', x: 0, y: 18, w: 24, h: 30, frames: 1 },
      autumn_tree: { sheet: 'tileset_overworld.png', x: 24, y: 18, w: 24, h: 30, frames: 1 },
      stardew_cottage: { sheet: 'tileset_overworld.png', x: 0, y: 64, w: 80, h: 80, frames: 1 },
      stardew_lab: { sheet: 'tileset_overworld.png', x: 80, y: 64, w: 112, h: 88, frames: 1 },

      campfire: { sheet: 'objects_interactive.png', x: 0, y: 0, w: 16, h: 16, frames: 4 },
      barrel: { sheet: 'objects_interactive.png', x: 64, y: 0, w: 16, h: 16, frames: 1 },
      crate: { sheet: 'objects_interactive.png', x: 80, y: 0, w: 16, h: 16, frames: 1 },
      stump: { sheet: 'objects_interactive.png', x: 96, y: 0, w: 16, h: 16, frames: 1 },
      boulder: { sheet: 'objects_interactive.png', x: 112, y: 0, w: 16, h: 16, frames: 2 },
      signpost: { sheet: 'objects_interactive.png', x: 144, y: 0, w: 16, h: 16, frames: 1 },
      bench: { sheet: 'objects_interactive.png', x: 160, y: 0, w: 32, h: 16, frames: 1 },
      brazier: { sheet: 'objects_interactive.png', x: 0, y: 24, w: 16, h: 24, frames: 4 },
      lantern: { sheet: 'objects_interactive.png', x: 64, y: 24, w: 16, h: 24, frames: 1 },
      relic_closed: { sheet: 'objects_interactive.png', x: 80, y: 24, w: 16, h: 20, frames: 4 },
      relic_open: { sheet: 'objects_interactive.png', x: 144, y: 24, w: 16, h: 20, frames: 1 },

      hero_walk: { sheet: 'characters_sheet.png', x: 0, y: 0, w: 32, h: 32, frames: 22 },
      npc_professor: { sheet: 'characters_sheet.png', x: 0, y: 32, w: 32, h: 32, frames: 22 },
      npc_scout: { sheet: 'characters_sheet.png', x: 0, y: 64, w: 32, h: 32, frames: 22 },
      npc_architect: { sheet: 'characters_sheet.png', x: 0, y: 96, w: 32, h: 32, frames: 22 },
      npc_elder: { sheet: 'characters_sheet.png', x: 0, y: 128, w: 32, h: 32, frames: 22 },
      meadow_slime: { sheet: 'characters_sheet.png', x: 0, y: 160, w: 16, h: 16, frames: 8 },
      bloom_bud: { sheet: 'characters_sheet.png', x: 0, y: 176, w: 16, h: 16, frames: 4 },

      icon_orb: { sheet: 'vfx_and_ui_icons.png', x: 0, y: 0, w: 16, h: 16, frames: 1 },
      icon_coin: { sheet: 'vfx_and_ui_icons.png', x: 64, y: 0, w: 16, h: 16, frames: 1 },
      ...creatureRegions
    }
  };

  fs.writeFileSync(path.join(outDir, 'atlas.json'), JSON.stringify(atlas, null, 2) + '\n', 'utf8');
  console.log('Generated 5 Crisp Pixel PNG sheets and atlas.json (Aether Verdant Pixel Cozy)!');
}

runSpriteGeneration();

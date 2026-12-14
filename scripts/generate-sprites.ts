import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Aether Modern Pixel 32 Palette (HEX -> RGBA)
const PAL: Record<string, [number, number, number, number]> = {
  _: [0, 0, 0, 0],
  OUT: [24, 20, 37, 255], // #181425 deep indigo outline
  SHD: [38, 43, 68, 255], // #262b44 cool shadow
  SLT: [58, 68, 102, 255], // #3a4466 slate mid
  SLH: [90, 105, 136, 255], // #5a6988 slate light

  GDK: [25, 60, 62, 255], // #193c3e deep forest
  GMD: [38, 92, 66, 255], // #265c42 lush dark green
  GBA: [62, 137, 72, 255], // #3e8948 meadow base green
  GLT: [99, 199, 77, 255], // #63c74d bright leaf green
  GMN: [168, 230, 207, 255], // #a8e6cf mint highlight

  WDK: [18, 78, 137, 255], // #124e89 deep sapphire water
  WMD: [0, 149, 233, 255], // #0095e9 azure stream
  WLT: [44, 232, 245, 255], // #2ce8f5 crystal foam
  CLD: [192, 203, 220, 255], // #c0cbdc silver stone

  EDK: [63, 40, 50, 255], // #3f2832 dark bark
  EMD: [115, 62, 57, 255], // #733e39 warm umber timber
  ELT: [173, 119, 87, 255], // #ad7757 oak plank
  SND: [228, 166, 114, 255], // #e4a672 warm path/skin
  CRM: [234, 212, 170, 255], // #ead4aa cream stone/skin highlight

  RDK: [158, 40, 53, 255], // #9e2835 crimson roof dark
  RMD: [228, 59, 68, 255], // #e43b44 vibrant red
  ORG: [247, 118, 34, 255], // #f77622 warm amber
  GLD: [254, 174, 52, 255], // #feae34 golden block
  YLW: [254, 231, 97, 255], // #fee761 bright sun yellow

  VDK: [104, 56, 108, 255], // #68386c mystic violet
  VLT: [181, 80, 136, 255], // #b55088 blossom magenta
  PNK: [246, 117, 122, 255], // #f6757a coral petal
  WHT: [255, 255, 255, 255] // #ffffff pure sparkle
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

  pset(x: number, y: number, color: [number, number, number, number]): void {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const idx = (y * this.width + x) * 4;
    this.data[idx] = color[0];
    this.data[idx + 1] = color[1];
    this.data[idx + 2] = color[2];
    this.data[idx + 3] = color[3];
  }

  rect(x: number, y: number, w: number, h: number, color: [number, number, number, number]): void {
    for (let py = y; py < y + h; py++) {
      for (let px = x; px < x + w; px++) {
        this.pset(px, py, color);
      }
    }
  }

  borderRect(
    x: number,
    y: number,
    w: number,
    h: number,
    fill: [number, number, number, number],
    border: [number, number, number, number]
  ): void {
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

  circle(cx: number, cy: number, r: number, color: [number, number, number, number]): void {
    const r2 = r * r;
    for (let py = Math.floor(cy - r); py <= Math.ceil(cy + r); py++) {
      for (let px = Math.floor(cx - r); px <= Math.ceil(cx + r); px++) {
        const dx = px - cx;
        const dy = py - cy;
        if (dx * dx + dy * dy <= r2) {
          this.pset(px, py, color);
        }
      }
    }
  }

  toPngBuffer(): Buffer {
    const raw = Buffer.alloc((this.width * 4 + 1) * this.height);
    for (let y = 0; y < this.height; y++) {
      const rowStart = y * (this.width * 4 + 1);
      raw[rowStart] = 0; // Filter type 0 (None)
      const srcStart = y * this.width * 4;
      Buffer.from(this.data.buffer, srcStart, this.width * 4).copy(raw, rowStart + 1);
    }
    const compressed = zlib.deflateSync(raw, { level: 9 });

    const ihdr = Buffer.alloc(13);
    ihdr.writeUInt32BE(this.width, 0);
    ihdr.writeUInt32BE(this.height, 4);
    ihdr[8] = 8; // bit depth
    ihdr[9] = 6; // RGBA
    ihdr[10] = 0;
    ihdr[11] = 0;
    ihdr[12] = 0;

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
  const crcInput = Buffer.concat([typeBuf, data]);
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(crcInput), 0);
  return Buffer.concat([lenBuf, typeBuf, data, crcBuf]);
}

function generateTileset(): PixelSurface {
  // 16 columns x 4 rows of 16x16 tiles = 256x64
  const s = new PixelSurface(256, 64);
  const tileXY = (slot: number) => [(slot % 16) * 16, Math.floor(slot / 16) * 16];

  const paintGrassBase = (ox: number, oy: number, rich: boolean) => {
    s.rect(ox, oy, 16, 16, PAL.GBA);
    // Soft pixel dither highlights
    for (let y = 0; y < 16; y += 4) {
      for (let x = (y % 8 === 0 ? 1 : 3); x < 16; x += 6) {
        s.pset(ox + x, oy + y, PAL.GLT);
      }
    }
    if (rich) {
      // Crisp 3-pixel grass blades
      for (const [bx, by] of [
        [3, 5],
        [10, 11],
        [12, 4]
      ]) {
        s.pset(ox + bx, oy + by, PAL.GMD);
        s.pset(ox + bx, oy + by - 1, PAL.GLT);
        s.pset(ox + bx + 1, oy + by - 1, PAL.GMN);
      }
    }
  };

  // Slot 0: GRASS_PLAIN, Slot 1: GRASS_TUFT
  paintGrassBase(...(tileXY(0) as [number, number]), false);
  paintGrassBase(...(tileXY(1) as [number, number]), true);

  // Slot 2: STONE_PATH (warm sandy cobblestone)
  {
    const [ox, oy] = tileXY(2);
    s.rect(ox, oy, 16, 16, PAL.SND);
    s.rect(ox + 1, oy + 1, 6, 6, PAL.CRM);
    s.rect(ox + 9, oy + 2, 6, 5, PAL.CRM);
    s.rect(ox + 2, oy + 9, 7, 5, PAL.CRM);
    s.rect(ox + 10, oy + 9, 5, 5, PAL.CRM);
    s.pset(ox + 7, oy + 7, PAL.ELT);
    s.pset(ox + 8, oy + 14, PAL.ELT);
  }

  // Slot 3: WOOD_BRIDGE
  {
    const [ox, oy] = tileXY(3);
    s.rect(ox, oy, 16, 16, PAL.ELT);
    for (let y = 0; y < 16; y += 4) {
      s.rect(ox, oy + y, 16, 1, PAL.EMD);
      s.rect(ox + 1, oy + y + 1, 14, 1, PAL.SND);
    }
    s.rect(ox, oy, 16, 2, PAL.EDK);
    s.rect(ox, oy + 14, 16, 2, PAL.EDK);
  }

  // Slots 4, 24, 25, 26: WATER_STREAM (4 animation frames)
  const waterSlots = [4, 24, 25, 26];
  waterSlots.forEach((slot, frame) => {
    const [ox, oy] = tileXY(slot);
    s.rect(ox, oy, 16, 16, PAL.WMD);
    s.rect(ox, oy, 2, 16, PAL.WDK);
    for (let y = 2; y < 15; y += 4) {
      const waveX = (frame * 3 + y) % 12;
      s.rect(ox + 2 + waveX, oy + y, 3, 1, PAL.WLT);
      if (waveX % 2 === 0) s.pset(ox + 3 + waveX, oy + y, PAL.WHT);
    }
  });

  // Slot 5: LEDGE_SOUTH (raised grass lip with rocky 3D drop shadow)
  {
    const [ox, oy] = tileXY(5);
    paintGrassBase(ox, oy, false);
    s.rect(ox, oy + 9, 16, 2, PAL.GLT);
    s.rect(ox, oy + 11, 16, 3, PAL.EMD);
    s.rect(ox, oy + 14, 16, 2, PAL.OUT);
  }

  // Slot 6: LEDGE_EAST
  {
    const [ox, oy] = tileXY(6);
    paintGrassBase(ox, oy, false);
    s.rect(ox + 9, oy, 2, 16, PAL.GLT);
    s.rect(ox + 11, oy, 3, 16, PAL.EMD);
    s.rect(ox + 14, oy, 2, 16, PAL.OUT);
  }

  // Slot 7: STREAM_GAP (narrow sparkling rapids with mossy stepping stones hint)
  {
    const [ox, oy] = tileXY(7);
    s.rect(ox, oy, 16, 16, PAL.WDK);
    s.rect(ox + 2, oy, 12, 16, PAL.WMD);
    s.rect(ox + 3, oy + 3, 3, 3, PAL.WLT);
    s.rect(ox + 10, oy + 10, 3, 3, PAL.WLT);
    s.circle(ox + 8, oy + 8, 2, PAL.CLD);
  }

  // Slot 8: PLAZA_TILE (clean ivory/slate courtyard bricks)
  {
    const [ox, oy] = tileXY(8);
    s.rect(ox, oy, 16, 16, PAL.CLD);
    s.borderRect(ox, oy, 8, 8, PAL.CRM, PAL.SLH);
    s.borderRect(ox + 8, oy, 8, 8, PAL.CLD, PAL.SLH);
    s.borderRect(ox, oy + 8, 8, 8, PAL.CLD, PAL.SLH);
    s.borderRect(ox + 8, oy + 8, 8, 8, PAL.CRM, PAL.SLH);
  }

  // Slot 9: GARDEN_SOIL
  {
    const [ox, oy] = tileXY(9);
    s.rect(ox, oy, 16, 16, PAL.EMD);
    for (let x = 2; x < 14; x += 3) {
      s.pset(ox + x, oy + 4, PAL.ELT);
      s.pset(ox + x + 1, oy + 11, PAL.EDK);
    }
  }

  // Slots 10, 27, 28: FLOWER_SWAY (3 animation frames, transparent bg!)
  [10, 27, 28].forEach((slot, frame) => {
    const [ox, oy] = tileXY(slot);
    const shift = frame === 1 ? -1 : frame === 2 ? 1 : 0;
    for (const [fx, fy, petal] of [
      [5, 6, PAL.PNK],
      [11, 11, PAL.YLW]
    ] as const) {
      s.rect(ox + fx, oy + fy + 2, 1, 3, PAL.GMD);
      s.pset(ox + fx - 1, oy + fy + 3, PAL.GLT);
      const cx = ox + fx + shift;
      const cy = oy + fy;
      s.pset(cx - 1, cy, petal);
      s.pset(cx + 1, cy, petal);
      s.pset(cx, cy - 1, petal);
      s.pset(cx, cy + 1, petal);
      s.pset(cx, cy, PAL.WHT);
    }
  });

  // Slot 11: TREE_BASE & Slot 20: TREE_CANOPY
  {
    const [ox, oy] = tileXY(11);
    s.circle(ox + 8, oy + 13, 5, PAL.SHD);
    s.borderRect(ox + 5, oy + 6, 6, 9, PAL.EMD, PAL.OUT);
    s.rect(ox + 6, oy + 7, 2, 7, PAL.ELT);
    s.circle(ox + 8, oy + 4, 6, PAL.GMD);
    s.circle(ox + 8, oy + 3, 4, PAL.GBA);

    const [cx, cy] = tileXY(20);
    s.circle(cx + 8, cy + 9, 7, PAL.OUT);
    s.circle(cx + 8, cy + 8, 6, PAL.GMD);
    s.circle(cx + 7, cy + 6, 5, PAL.GBA);
    s.circle(cx + 6, cy + 4, 3, PAL.GLT);
    s.pset(cx + 5, cy + 3, PAL.GMN);
  }

  // Slot 12: WOOD_FENCE
  {
    const [ox, oy] = tileXY(12);
    s.borderRect(ox + 2, oy + 4, 3, 11, PAL.ELT, PAL.OUT);
    s.borderRect(ox + 11, oy + 4, 3, 11, PAL.ELT, PAL.OUT);
    s.rect(ox, oy + 6, 16, 2, PAL.SND);
    s.rect(ox, oy + 10, 16, 2, PAL.EMD);
  }

  // Slot 13: HOUSE_WALL, Slot 14: HOUSE_DOOR, Slot 21: HOUSE_ROOF
  {
    const [wx, wy] = tileXY(13);
    s.borderRect(wx, wy, 16, 16, PAL.CRM, PAL.EDK);
    s.borderRect(wx + 4, wy + 4, 8, 7, PAL.WLT, PAL.EMD);
    s.rect(wx + 7, wy + 4, 2, 7, PAL.EMD);
    s.rect(wx + 4, wy + 7, 8, 1, PAL.EMD);

    const [dx, dy] = tileXY(14);
    s.borderRect(dx, dy, 16, 16, PAL.CRM, PAL.EDK);
    s.borderRect(dx + 3, dy + 2, 10, 14, PAL.EMD, PAL.OUT);
    s.rect(dx + 4, dy + 3, 8, 12, PAL.ELT);
    s.pset(dx + 10, dy + 9, PAL.YLW);

    const [rx, ry] = tileXY(21);
    s.rect(rx, ry, 16, 16, PAL.RDK);
    for (let y = 1; y < 15; y += 4) {
      s.rect(rx, ry + y, 16, 2, PAL.RMD);
      s.pset(rx + (y % 8 === 1 ? 3 : 11), ry + y, PAL.ORG);
    }
    s.rect(rx, ry + 14, 16, 2, PAL.OUT);
  }

  // Slot 15: LAB_WALL, Slot 16: LAB_DOOR, Slot 22: LAB_ROOF
  {
    const [wx, wy] = tileXY(15);
    s.borderRect(wx, wy, 16, 16, PAL.CLD, PAL.SLT);
    s.rect(wx + 2, wy + 3, 12, 2, PAL.WMD);
    s.borderRect(wx + 4, wy + 7, 8, 6, PAL.WLT, PAL.WDK);

    const [dx, dy] = tileXY(16);
    s.borderRect(dx, dy, 16, 16, PAL.CLD, PAL.SLT);
    s.borderRect(dx + 2, dy + 2, 12, 14, PAL.WDK, PAL.OUT);
    s.rect(dx + 4, dy + 3, 8, 12, PAL.WLT);
    s.rect(dx + 7, dy + 3, 2, 12, PAL.SLT);

    const [rx, ry] = tileXY(22);
    s.rect(rx, ry, 16, 16, PAL.WDK);
    for (let y = 1; y < 15; y += 4) {
      s.rect(rx, ry + y, 16, 2, PAL.WMD);
      s.pset(rx + 6, ry + y, PAL.WLT);
    }
    s.rect(rx, ry + 14, 16, 2, PAL.OUT);
  }

  // Slot 17: BOULDER
  {
    const [ox, oy] = tileXY(17);
    s.circle(ox + 8, oy + 9, 6, PAL.OUT);
    s.circle(ox + 8, oy + 8, 5, PAL.SLT);
    s.circle(ox + 7, oy + 6, 3, PAL.SLH);
    s.pset(ox + 6, oy + 5, PAL.CLD);
  }

  // Slot 18: LANTERN_POST
  {
    const [ox, oy] = tileXY(18);
    s.borderRect(ox + 7, oy + 6, 2, 9, PAL.SHD, PAL.OUT);
    s.borderRect(ox + 5, oy + 2, 6, 5, PAL.YLW, PAL.OUT);
    s.pset(ox + 7, oy + 4, PAL.WHT);
    s.pset(ox + 8, oy + 4, PAL.WHT);
  }

  // Slot 19: WOOD_BENCH
  {
    const [ox, oy] = tileXY(19);
    s.borderRect(ox + 1, oy + 5, 14, 4, PAL.ELT, PAL.OUT);
    s.borderRect(ox + 1, oy + 9, 14, 3, PAL.SND, PAL.OUT);
    s.rect(ox + 2, oy + 12, 2, 3, PAL.OUT);
    s.rect(ox + 12, oy + 12, 2, 3, PAL.OUT);
  }

  // Slot 23: ARCH_TOP
  {
    const [ox, oy] = tileXY(23);
    s.borderRect(ox, oy + 3, 16, 6, PAL.EMD, PAL.OUT);
    s.rect(ox + 2, oy + 5, 12, 2, PAL.GLD);
  }

  return s;
}

function generateInteractiveObjects(): PixelSurface {
  // 8 columns x 2 rows of 16x16 = 128x32
  const s = new PixelSurface(128, 32);

  // Frames 0..3: Golden '?' Mystery Block (shimmer animation)
  for (let f = 0; f < 4; f++) {
    const ox = f * 16;
    const fill = f === 1 ? PAL.YLW : f === 3 ? PAL.ORG : PAL.GLD;
    s.borderRect(ox + 1, 1, 14, 14, fill, PAL.OUT);
    // Bevel highlight
    s.rect(ox + 2, 2, 12, 1, PAL.WHT);
    s.rect(ox + 2, 2, 1, 12, PAL.YLW);
    s.rect(ox + 2, 13, 12, 1, PAL.EMD);
    // 4 Corner rivets
    for (const [rx, ry] of [
      [3, 3],
      [12, 3],
      [3, 12],
      [12, 12]
    ]) {
      s.pset(ox + rx, ry, PAL.OUT);
    }
    // Crisp '?' glyph + drop shadow
    const qPixels = [
      [6, 4],
      [7, 4],
      [8, 4],
      [9, 4],
      [9, 5],
      [9, 6],
      [8, 7],
      [7, 7],
      [7, 8],
      [7, 10]
    ];
    for (const [qx, qy] of qPixels) {
      s.pset(ox + qx + 1, qy + 1, PAL.EMD);
    }
    for (const [qx, qy] of qPixels) {
      s.pset(ox + qx, qy, PAL.WHT);
    }
  }

  // Frame 4: Depleted / Opened Mystery Block
  {
    const ox = 4 * 16;
    s.borderRect(ox + 1, 1, 14, 14, PAL.SLT, PAL.OUT);
    s.rect(ox + 2, 2, 12, 1, PAL.SLH);
    for (const [rx, ry] of [
      [3, 3],
      [12, 3],
      [3, 12],
      [12, 12]
    ]) {
      s.pset(ox + rx, ry, PAL.OUT);
    }
  }

  // Frame 5: Wooden Signpost
  {
    const ox = 5 * 16;
    s.borderRect(ox + 7, 9, 2, 6, PAL.EMD, PAL.OUT);
    s.borderRect(ox + 2, 2, 12, 8, PAL.ELT, PAL.OUT);
    s.rect(ox + 4, 4, 8, 1, PAL.CRM);
    s.rect(ox + 4, 6, 6, 1, PAL.CRM);
  }

  return s;
}

function generateCharactersSheet(): PixelSurface {
  // Each frame is 20x24.
  // 6 columns (idle0, walk1, idle1, walk2, dash, jump) x 8 rows:
  // Rows 0..3: Player (down, up, left, right)
  // Row 4: Professor Linh, Row 5: Rookie Minh, Row 6: Architect An, Row 7: Elder Mai
  const s = new PixelSurface(20 * 6, 24 * 8);

  const drawChibi = (
    col: number,
    row: number,
    dir: 'down' | 'up' | 'left' | 'right',
    pose: 'idle0' | 'walk1' | 'idle1' | 'walk2' | 'dash' | 'jump',
    colors: {
      hair: [number, number, number, number];
      tunic: [number, number, number, number];
      accent: [number, number, number, number];
      pants: [number, number, number, number];
    }
  ) => {
    const ox = col * 20;
    const oy = row * 24;
    const bob = pose === 'walk1' || pose === 'walk2' ? -1 : pose === 'idle1' ? 1 : pose === 'jump' ? -2 : 0;
    const leanX = pose === 'dash' ? (dir === 'left' ? -1 : dir === 'right' ? 1 : 0) : 0;

    // Boots / Feet
    const leftFootY = oy + 19 + (pose === 'walk1' ? -1 : pose === 'jump' ? -2 : 0);
    const rightFootY = oy + 19 + (pose === 'walk2' ? -1 : pose === 'jump' ? -1 : 0);
    s.borderRect(ox + 6 + leanX, leftFootY, 3, 4, PAL.EDK, PAL.OUT);
    s.borderRect(ox + 11 + leanX, rightFootY, 3, 4, PAL.EDK, PAL.OUT);

    // Pants & Tunic
    s.borderRect(ox + 6 + leanX, oy + 15 + bob, 8, 5, colors.pants, PAL.OUT);
    s.borderRect(ox + 5 + leanX, oy + 10 + bob, 10, 6, colors.tunic, PAL.OUT);
    // Scarf / Belt Accent
    s.rect(ox + 6 + leanX, oy + 10 + bob, 8, 2, colors.accent);

    // Arms
    const armSwing = pose === 'walk1' ? 1 : pose === 'walk2' ? -1 : pose === 'jump' ? -2 : 0;
    s.borderRect(ox + 3 + leanX, oy + 11 + bob + armSwing, 3, 5, colors.tunic, PAL.OUT);
    s.borderRect(ox + 14 + leanX, oy + 11 + bob - armSwing, 3, 5, colors.tunic, PAL.OUT);

    // Head (chibi crisp)
    s.borderRect(ox + 5 + leanX, oy + 3 + bob, 10, 8, PAL.CRM, PAL.OUT);
    // Hair cap & bangs
    s.borderRect(ox + 4 + leanX, oy + 1 + bob, 12, 4, colors.hair, PAL.OUT);
    if (dir === 'up') {
      s.borderRect(ox + 5 + leanX, oy + 3 + bob, 10, 7, colors.hair, PAL.OUT);
    } else if (dir === 'down') {
      s.rect(ox + 7 + leanX, oy + 7 + bob, 2, 2, PAL.OUT);
      s.rect(ox + 11 + leanX, oy + 7 + bob, 2, 2, PAL.OUT);
      s.pset(ox + 7 + leanX, oy + 7 + bob, PAL.WHT);
      s.pset(ox + 11 + leanX, oy + 7 + bob, PAL.WHT);
      // Warm cheek blush
      s.pset(ox + 6 + leanX, oy + 9 + bob, PAL.PNK);
      s.pset(ox + 13 + leanX, oy + 9 + bob, PAL.PNK);
    } else if (dir === 'left') {
      s.rect(ox + 11 + leanX, oy + 3 + bob, 4, 6, colors.hair);
      s.rect(ox + 6 + leanX, oy + 7 + bob, 2, 2, PAL.OUT);
      s.pset(ox + 6 + leanX, oy + 7 + bob, PAL.WHT);
    } else if (dir === 'right') {
      s.rect(ox + 5 + leanX, oy + 3 + bob, 4, 6, colors.hair);
      s.rect(ox + 12 + leanX, oy + 7 + bob, 2, 2, PAL.OUT);
      s.pset(ox + 13 + leanX, oy + 7 + bob, PAL.WHT);
    }
  };

  const dirs = ['down', 'up', 'left', 'right'] as const;
  const poses = ['idle0', 'walk1', 'idle1', 'walk2', 'dash', 'jump'] as const;

  // Player rows 0..3
  dirs.forEach((dir, dIdx) => {
    poses.forEach((pose, pIdx) => {
      drawChibi(pIdx, dIdx, dir, pose, {
        hair: PAL.SHD,
        tunic: PAL.WMD,
        accent: PAL.GLD,
        pants: PAL.SLT
      });
    });
  });

  // NPCs rows 4..7 (columns 0..3 = down, up, left, right)
  const npcConfigs = [
    { row: 4, hair: PAL.CLD, tunic: PAL.WHT, accent: PAL.WLT, pants: PAL.SLT }, // Prof Linh
    { row: 5, hair: PAL.EMD, tunic: PAL.GBA, accent: PAL.YLW, pants: PAL.GDK }, // Rookie Minh
    { row: 6, hair: PAL.GLD, tunic: PAL.ORG, accent: PAL.CRM, pants: PAL.SHD }, // Architect An
    { row: 7, hair: PAL.CLD, tunic: PAL.VDK, accent: PAL.PNK, pants: PAL.EDK } // Elder Mai
  ];
  for (const npc of npcConfigs) {
    dirs.forEach((dir, dIdx) => {
      drawChibi(dIdx, npc.row, dir, 'idle0', npc);
    });
  }

  return s;
}

function generateVfxAndIcons(): PixelSurface {
  const s = new PixelSurface(128, 32);
  // 0: Aether Orb
  s.circle(8, 8, 6, PAL.OUT);
  s.circle(8, 8, 5, PAL.WMD);
  s.rect(3, 8, 11, 1, PAL.OUT);
  s.circle(8, 8, 2, PAL.WLT);
  s.pset(6, 5, PAL.WHT);

  // 1: Dew Potion
  s.borderRect(16 + 5, 3, 6, 3, PAL.ELT, PAL.OUT);
  s.circle(16 + 8, 10, 5, PAL.OUT);
  s.circle(16 + 8, 10, 4, PAL.GLT);
  s.pset(16 + 6, 8, PAL.WHT);

  // 2: Honey Berry
  s.circle(32 + 8, 9, 5, PAL.OUT);
  s.circle(32 + 8, 9, 4, PAL.GLD);
  s.rect(32 + 7, 3, 2, 2, PAL.GLT);

  // 3: Ember Charm
  s.circle(48 + 8, 9, 5, PAL.OUT);
  s.circle(48 + 8, 9, 4, PAL.RMD);
  s.circle(48 + 8, 9, 2, PAL.YLW);

  // 4: Gold Coin
  s.circle(64 + 8, 8, 5, PAL.OUT);
  s.circle(64 + 8, 8, 4, PAL.GLD);
  s.rect(64 + 7, 5, 2, 6, PAL.YLW);

  return s;
}

export function runSpriteGeneration(): void {
  const outDir = path.resolve(process.cwd(), 'public/assets/sprites');
  fs.mkdirSync(outDir, { recursive: true });

  const tileset = generateTileset();
  const objects = generateInteractiveObjects();
  const characters = generateCharactersSheet();
  const icons = generateVfxAndIcons();

  fs.writeFileSync(path.join(outDir, 'tileset_overworld.png'), tileset.toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'objects_interactive.png'), objects.toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'characters_sheet.png'), characters.toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'vfx_and_ui_icons.png'), icons.toPngBuffer());

  const atlas = {
    paletteName: 'Aether Modern Pixel 32',
    generatedAt: '2026-12-14',
    sheets: {
      tileset_overworld: {
        file: 'tileset_overworld.png',
        tileWidth: 16,
        tileHeight: 16,
        columns: 16,
        animatedTiles: {
          '4': [4, 24, 25, 26],
          '10': [10, 27, 28]
        }
      },
      objects_interactive: {
        file: 'objects_interactive.png',
        frameWidth: 16,
        frameHeight: 16,
        frames: {
          mystery_block_active: [0, 1, 2, 3],
          mystery_block_empty: [4],
          signpost: [5]
        }
      },
      characters_sheet: {
        file: 'characters_sheet.png',
        frameWidth: 20,
        frameHeight: 24,
        playerRows: { down: 0, up: 1, left: 2, right: 3 },
        npcRows: {
          npc_professor: 4,
          npc_scout: 5,
          npc_architect: 6,
          npc_elder: 7
        }
      },
      vfx_and_ui_icons: {
        file: 'vfx_and_ui_icons.png',
        frameWidth: 16,
        frameHeight: 16,
        frames: {
          orb_basic: 0,
          potion_dew: 1,
          berry_honey: 2,
          charm_fire: 3,
          coin: 4
        }
      }
    }
  };

  fs.writeFileSync(path.join(outDir, 'atlas.json'), JSON.stringify(atlas, null, 2) + '\n', 'utf8');
  console.log('Generated 4 PNG sprite sheets and atlas.json in public/assets/sprites/');
}

runSpriteGeneration();

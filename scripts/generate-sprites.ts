import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';

// Aether Botanical HD-2D Palette (HEX -> RGBA)
const PAL: Record<string, [number, number, number, number]> = {
  _: [0, 0, 0, 0],
  OUT: [31, 41, 45, 255], // #1f292d soft botanical ink
  SHD: [31, 64, 55, 255], // #1f4037 deep canopy shadow
  SLT: [47, 93, 71, 255], // #2f5d47 dark foliage
  SLH: [110, 128, 122, 255], // #6e807a mossy slate

  GDK: [31, 64, 55, 255], // #1f4037 deep forest
  GMD: [47, 93, 71, 255], // #2f5d47 lush foliage
  GBA: [74, 133, 82, 255], // #4a8552 sunlit meadow
  GLT: [114, 176, 91, 255], // #72b05b bright grass
  GMN: [183, 219, 121, 255], // #b7db79 golden sun tip

  WDK: [22, 83, 126, 255], // #16537e deep stream
  WMD: [36, 137, 181, 255], // #2489b5 crystal brook
  WLT: [111, 211, 232, 255], // #6fd3e8 caustic highlight
  CLD: [223, 248, 255, 255], // #dff8ff foam & ice

  EDK: [59, 40, 32, 255], // #3b2820 dark oak bark
  EMD: [109, 76, 61, 255], // #6d4c3d warm wood
  ELT: [169, 124, 91, 255], // #a97c5b oak plank
  SND: [216, 183, 142, 255], // #d8b78e sandy path
  CRM: [231, 220, 197, 255], // #e7dcc5 cream stone/wall

  RDK: [158, 60, 50, 255], // #9e3c32 terracotta dark
  RMD: [185, 76, 62, 255], // #b94c3e terracotta tile
  ORG: [217, 107, 67, 255], // #d96b43 warm sunset tile
  GLD: [244, 162, 54, 255], // #f4a236 relic amber
  YLW: [255, 232, 133, 255], // #ffe885 sunbeam gold

  VDK: [110, 76, 138, 255], // #6e4c8a lavender shadow
  VLT: [201, 167, 235, 255], // #c9a7eb soft lavender
  PNK: [244, 140, 148, 255], // #f48c94 cherry blossom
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

function generateTilesetTexture(): PixelSurface {
  // 512x128 botanical HD tile texture sheet (32x32 per slot)
  const s = new PixelSurface(512, 128);
  const slotXY = (slot: number) => [(slot % 16) * 32, Math.floor(slot / 16) * 32];

  // Meadow base grass & leaf clusters
  for (const slot of [0, 1]) {
    const [ox, oy] = slotXY(slot);
    s.rect(ox, oy, 32, 32, PAL.GBA);
    for (let i = 0; i < 18; i++) {
      const gx = ox + ((i * 11 + slot * 7) % 28) + 2;
      const gy = oy + ((i * 17 + slot * 5) % 26) + 3;
      s.pset(gx, gy, PAL.GMD);
      s.pset(gx, gy - 1, PAL.GLT);
      s.pset(gx + 1, gy - 2, PAL.GMN);
    }
  }

  // Stream water texture
  for (const slot of [4, 24, 25, 26]) {
    const [ox, oy] = slotXY(slot);
    s.rect(ox, oy, 32, 32, PAL.WMD);
    s.circle(ox + 9, oy + 10, 4, PAL.WDK);
    s.circle(ox + 22, oy + 22, 3, PAL.SLH);
    s.rect(ox + 4, oy + 6, 8, 2, PAL.WLT);
    s.rect(ox + 16, oy + 18, 9, 2, PAL.CLD);
  }

  // Stone path & plaza
  {
    const [ox, oy] = slotXY(2);
    s.rect(ox, oy, 32, 32, PAL.SND);
    s.circle(ox + 9, oy + 9, 5, PAL.CRM);
    s.circle(ox + 22, oy + 11, 4, PAL.CRM);
    s.circle(ox + 15, oy + 23, 5, PAL.CRM);
  }

  return s;
}

function generateInteractiveObjects(): PixelSurface {
  // 256x64 HD Relic Stones (Ancient Runic Stones) & Signposts (32x32 per frame)
  const s = new PixelSurface(256, 64);

  // Frames 0..3: Glowing Ancient Relic Stone (runes pulsing amber/gold)
  for (let f = 0; f < 4; f++) {
    const ox = f * 32;
    const runeColor = f === 1 ? PAL.WHT : f === 3 ? PAL.WLT : PAL.YLW;
    // Mossy stone octahedron silhouette
    s.circle(ox + 16, 16, 12, PAL.OUT);
    s.circle(ox + 16, 16, 10, PAL.SLH);
    s.circle(ox + 15, 14, 8, PAL.CRM);
    s.circle(ox + 19, 21, 5, PAL.GLT); // moss accent
    // Glowing center rune diamond
    s.circle(ox + 16, 15, 4, PAL.GLD);
    s.circle(ox + 16, 15, 2, runeColor);
  }

  // Frame 4: Awakened / Depleted Mossy Relic Stone
  {
    const ox = 4 * 32;
    s.circle(ox + 16, 18, 11, PAL.OUT);
    s.circle(ox + 16, 18, 9, PAL.SLT);
    s.circle(ox + 15, 16, 6, PAL.SLH);
    s.circle(ox + 19, 21, 4, PAL.GBA);
  }

  // Frame 5: Wooden Signpost
  {
    const ox = 5 * 32;
    s.borderRect(ox + 13, 18, 6, 12, PAL.EMD, PAL.OUT);
    s.borderRect(ox + 4, 5, 24, 15, PAL.ELT, PAL.OUT);
    s.rect(ox + 7, 9, 18, 2, PAL.CRM);
    s.rect(ox + 7, 13, 14, 2, PAL.CRM);
  }

  return s;
}

function generateCharactersSheet(): PixelSurface {
  // 240x384 HD Traveler & NPC reference portraits (40x48 per frame)
  const s = new PixelSurface(240, 384);
  const dirs = ['down', 'up', 'left', 'right'] as const;
  const npcColors = [
    { row: 0, hair: PAL.EDK, tunic: PAL.WMD, scarf: PAL.GLD },
    { row: 1, hair: PAL.EDK, tunic: PAL.WMD, scarf: PAL.GLD },
    { row: 2, hair: PAL.EDK, tunic: PAL.WMD, scarf: PAL.GLD },
    { row: 3, hair: PAL.EDK, tunic: PAL.WMD, scarf: PAL.GLD },
    { row: 4, hair: PAL.CLD, tunic: PAL.WHT, scarf: PAL.WLT },
    { row: 5, hair: PAL.EMD, tunic: PAL.GBA, scarf: PAL.YLW },
    { row: 6, hair: PAL.GLD, tunic: PAL.ORG, scarf: PAL.CRM },
    { row: 7, hair: PAL.VDK, tunic: PAL.VLT, scarf: PAL.PNK }
  ];

  for (const cfg of npcColors) {
    for (let col = 0; col < 6; col++) {
      const ox = col * 40;
      const oy = cfg.row * 48;
      s.circle(ox + 20, oy + 32, 10, cfg.tunic);
      s.circle(ox + 20, oy + 23, 8, cfg.scarf);
      s.circle(ox + 20, oy + 14, 9, PAL.CRM);
      s.circle(ox + 20, oy + 10, 9, cfg.hair);
      if (dirs[cfg.row % 4] !== 'up') {
        s.pset(ox + 17, oy + 15, PAL.OUT);
        s.pset(ox + 23, oy + 15, PAL.OUT);
      }
    }
  }
  return s;
}

function generateVfxAndIcons(): PixelSurface {
  // 256x64 HD UI icons (32x32 per icon)
  const s = new PixelSurface(256, 64);
  // 0: Aether Orb
  s.circle(16, 16, 12, PAL.OUT);
  s.circle(16, 16, 10, PAL.WMD);
  s.circle(16, 16, 5, PAL.WLT);
  s.circle(12, 11, 3, PAL.WHT);

  // 1: Dew Potion
  s.circle(32 + 16, 19, 10, PAL.OUT);
  s.circle(32 + 16, 19, 8, PAL.GLT);
  s.borderRect(32 + 11, 5, 10, 6, PAL.ELT, PAL.OUT);

  // 2: Honey Berry
  s.circle(64 + 16, 18, 10, PAL.OUT);
  s.circle(64 + 16, 18, 8, PAL.GLD);
  s.circle(64 + 13, 14, 3, PAL.YLW);

  // 3: Ember Charm
  s.circle(96 + 16, 17, 10, PAL.OUT);
  s.circle(96 + 16, 17, 8, PAL.RMD);
  s.circle(96 + 16, 17, 4, PAL.YLW);

  // 4: Gold Coin
  s.circle(128 + 16, 16, 10, PAL.OUT);
  s.circle(128 + 16, 16, 8, PAL.GLD);
  s.rect(128 + 14, 10, 4, 12, PAL.YLW);

  return s;
}

export function runSpriteGeneration(): void {
  const outDir = path.resolve(process.cwd(), 'public/assets/sprites');
  fs.mkdirSync(outDir, { recursive: true });

  fs.writeFileSync(path.join(outDir, 'tileset_overworld.png'), generateTilesetTexture().toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'objects_interactive.png'), generateInteractiveObjects().toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'characters_sheet.png'), generateCharactersSheet().toPngBuffer());
  fs.writeFileSync(path.join(outDir, 'vfx_and_ui_icons.png'), generateVfxAndIcons().toPngBuffer());

  const atlas = {
    paletteName: 'Aether Botanical HD-2D',
    renderPipeline: 'Cozy Illustrated HD-2D Nature (1280x720 x DPR)',
    generatedAt: '2026-12-15',
    sheets: {
      tileset_overworld: { file: 'tileset_overworld.png', tileWidth: 32, tileHeight: 32, columns: 16 },
      objects_interactive: {
        file: 'objects_interactive.png',
        frameWidth: 32,
        frameHeight: 32,
        frames: {
          ancient_relic_active: [0, 1, 2, 3],
          ancient_relic_awakened: [4],
          signpost: [5]
        }
      },
      characters_sheet: { file: 'characters_sheet.png', frameWidth: 40, frameHeight: 48 },
      vfx_and_ui_icons: {
        file: 'vfx_and_ui_icons.png',
        frameWidth: 32,
        frameHeight: 32,
        frames: { orb_basic: 0, potion_dew: 1, berry_honey: 2, charm_fire: 3, coin: 4 }
      }
    }
  };

  fs.writeFileSync(path.join(outDir, 'atlas.json'), JSON.stringify(atlas, null, 2) + '\n', 'utf8');
  console.log('Generated 4 HD Botanical PNG textures and atlas.json in public/assets/sprites/');
}

runSpriteGeneration();

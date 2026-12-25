import type { Direction, TileType, VocationId } from '../types/game';

// Authentic Game Boy Color (Pokémon Crystal / Zelda Oracle) crisp-outline pixel art engine.
// Every sprite & key world prop uses a bold dark ink outline (#0d1117) and high-contrast 4-tone shading.

const INK = '#0d1117';

function px(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  u: number,
  x: number,
  y: number,
  w: number,
  h: number,
  color: string
) {
  ctx.fillStyle = color;
  ctx.fillRect(
    Math.floor(ox + x * u),
    Math.floor(oy + y * u),
    Math.ceil(w * u),
    Math.ceil(h * u)
  );
}

// Pixel-matrix sprite helper: draws a 16x16 ASCII sprite with crisp integer pixel snapping
function drawMatrix(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  rows: string[],
  palette: Record<string, string>,
  offsetY = 0
) {
  const dim = rows.length;
  const u = size / dim;
  for (let y = 0; y < dim; y++) {
    const row = rows[y];
    for (let x = 0; x < row.length; x++) {
      const ch = row[x];
      if (ch === '.' || ch === ' ') continue;
      const color = palette[ch];
      if (!color) continue;
      px(ctx, ox, oy + offsetY * u, u, x, y, 1, 1, color);
    }
  }
}

export function drawTile(
  ctx: CanvasRenderingContext2D,
  tile: TileType,
  tx: number,
  ty: number,
  tileSize: number,
  frame: number
) {
  const ox = tx * tileSize;
  const oy = ty * tileSize;
  const u = tileSize / 16;
  const hash = ((tx * 73 + ty * 37) % 13 + 13) % 13;

  switch (tile) {
    case 'grass': {
      // Refined GBC meadow grass with layered micro-tufts, clover & sunlit dither
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#56a140');
      if (hash % 2 === 0) {
        px(ctx, ox, oy, u, 0, 0, 16, 16, '#5ca844');
      }
      px(ctx, ox, oy, u, 1, 2, 2, 1, '#7ed15e');
      px(ctx, ox, oy, u, 2, 3, 2, 1, '#417d2e');
      px(ctx, ox, oy, u, 10, 8, 2, 1, '#7ed15e');
      px(ctx, ox, oy, u, 11, 9, 2, 1, '#417d2e');
      px(ctx, ox, oy, u, 7, 13, 2, 1, '#6abf4e');
      if (hash % 3 === 0) {
        px(ctx, ox, oy, u, 4, 11, 1, 2, '#346924');
        px(ctx, ox, oy, u, 5, 10, 1, 3, '#97e370');
        px(ctx, ox, oy, u, 6, 11, 1, 2, '#478a34');
      }
      if (hash === 4 || hash === 9) {
        px(ctx, ox, oy, u, 12, 3, 1, 2, '#346924');
        px(ctx, ox, oy, u, 13, 2, 1, 2, '#97e370');
      }
      if (hash === 1 || hash === 7) {
        // Tiny pebble or clover fleck
        px(ctx, ox, oy, u, 3, 6, 2, 1, '#3d742b');
        px(ctx, ox, oy, u, 3, 5, 1, 1, '#bbf7d0');
      }
      break;
    }

    case 'flowers': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#5ea844');
      const sway = Math.floor(frame / 26) % 2;
      const drawBloom = (bx: number, by: number, petal: string) => {
        px(ctx, ox, oy, u, bx, by + 3, 3, 2, '#2d5c22');
        px(ctx, ox, oy, u, bx - 1 + sway, by, 5, 3, INK);
        px(ctx, ox, oy, u, bx + sway, by - 1, 3, 5, INK);
        px(ctx, ox, oy, u, bx + sway, by, 3, 3, petal);
        px(ctx, ox, oy, u, bx + 1 + sway, by + 1, 1, 1, '#facc15');
      };
      drawBloom(3, 4, '#f8fafc');
      drawBloom(10, 9, '#f472b6');
      break;
    }

    case 'tall_grass': {
      // Iconic Pokémon Crystal outlined tall grass blades!
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#3b7a30');
      const sway = Math.floor(frame / 24) % 2;
      for (let row = 0; row < 2; row++) {
        const by = row === 0 ? 1 : 8;
        for (let col = 0; col < 3; col++) {
          const bx = 1 + col * 5;
          // Dark ink outline around each tuft
          px(ctx, ox, oy, u, bx + sway, by, 3, 6, INK);
          px(ctx, ox, oy, u, bx + 1 + sway, by - 1, 2, 1, INK);
          // Highlight & midtone blade
          px(ctx, ox, oy, u, bx + 1 + sway, by, 1, 4, '#95e066');
          px(ctx, ox, oy, u, bx + 2, by + 1, 1, 4, '#56a841');
          px(ctx, ox, oy, u, bx, by + 2, 1, 3, '#2d6124');
        }
      }
      break;
    }

    case 'path': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#d9bc86');
      // Crisp GBC pebbles & warm highlight dither
      px(ctx, ox, oy, u, 1, 2, 3, 2, '#ebd4a2');
      px(ctx, ox, oy, u, 10, 10, 3, 2, '#ebd4a2');
      px(ctx, ox, oy, u, 5, 6, 2, 1, '#a98750');
      px(ctx, ox, oy, u, 6, 7, 2, 1, '#7a5e35');
      px(ctx, ox, oy, u, 12, 3, 2, 1, '#a98750');
      px(ctx, ox, oy, u, 2, 12, 2, 2, '#b8965d');
      px(ctx, ox, oy, u, 3, 13, 1, 1, '#7a5e35');
      break;
    }

    case 'cobble': {
      // Town plaza cobblestone with defined ink seams
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#8f98a6');
      px(ctx, ox, oy, u, 0, 0, 16, 1, '#39404d');
      px(ctx, ox, oy, u, 0, 8, 16, 1, '#39404d');
      px(ctx, ox, oy, u, 0, 0, 1, 8, '#39404d');
      px(ctx, ox, oy, u, 8, 0, 1, 8, '#39404d');
      px(ctx, ox, oy, u, 4, 8, 1, 8, '#39404d');
      px(ctx, ox, oy, u, 12, 8, 1, 8, '#39404d');
      // Top bevel highlights
      px(ctx, ox, oy, u, 1, 1, 6, 2, '#b8c1cf');
      px(ctx, ox, oy, u, 9, 1, 6, 2, '#b8c1cf');
      px(ctx, ox, oy, u, 5, 9, 6, 2, '#b8c1cf');
      // Bottom shadows
      px(ctx, ox, oy, u, 1, 6, 7, 2, '#6c7585');
      px(ctx, ox, oy, u, 9, 6, 7, 2, '#6c7585');
      px(ctx, ox, oy, u, 5, 14, 7, 2, '#6c7585');
      break;
    }

    case 'tree': {
      // Detailed multi-lobe GBC canopy with cast ground shadow, textured bark & leaf clusters
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#488c38');
      px(ctx, ox, oy, u, 2, 13, 12, 3, '#21421b'); // soft cast shadow
      // Bark trunk with flared roots
      px(ctx, ox, oy, u, 4, 10, 8, 5, INK);
      px(ctx, ox, oy, u, 5, 10, 6, 4, '#6b3e1f');
      px(ctx, ox, oy, u, 6, 10, 3, 4, '#965c30');
      px(ctx, ox, oy, u, 7, 11, 1, 3, '#b87844');
      // Canopy bold ink outline
      px(ctx, ox, oy, u, 3, 0, 10, 11, INK);
      px(ctx, ox, oy, u, 1, 2, 14, 8, INK);
      px(ctx, ox, oy, u, 2, 1, 12, 10, INK);
      // Deep shadow foliage base
      px(ctx, ox, oy, u, 2, 3, 12, 6, '#1a4f22');
      px(ctx, ox, oy, u, 3, 2, 10, 8, '#23662c');
      // Layered mid-canopy lobes
      px(ctx, ox, oy, u, 2, 3, 5, 4, '#368a39');
      px(ctx, ox, oy, u, 9, 3, 5, 4, '#2f7c34');
      px(ctx, ox, oy, u, 4, 1, 8, 6, '#46a844');
      // Crisp sunlit pixel clusters
      px(ctx, ox, oy, u, 5, 1, 4, 2, '#86e362');
      px(ctx, ox, oy, u, 3, 3, 2, 2, '#74d154');
      px(ctx, ox, oy, u, 9, 2, 2, 2, '#86e362');
      px(ctx, ox, oy, u, 6, 4, 2, 1, '#a7f084');
      // Lower canopy ridge separation
      px(ctx, ox, oy, u, 3, 8, 10, 1, '#143b1a');
      px(ctx, ox, oy, u, 5, 7, 2, 1, '#317d35');
      px(ctx, ox, oy, u, 10, 7, 2, 1, '#26632a');
      break;
    }

    case 'roof_red':
    case 'roof_blue': {
      const dark = tile === 'roof_red' ? '#7f1d1d' : '#1e3a8a';
      const mid = tile === 'roof_red' ? '#b91c1c' : '#2563eb';
      const hi = tile === 'roof_red' ? '#ef4444' : '#60a5fa';
      px(ctx, ox, oy, u, 0, 0, 16, 16, mid);
      // Shingle rows with bold dark outlines
      for (let ry = 0; ry < 16; ry += 4) {
        px(ctx, ox, oy, u, 0, ry, 16, 1, INK);
        px(ctx, ox, oy, u, 0, ry + 1, 16, 1, hi);
        px(ctx, ox, oy, u, 0, ry + 3, 16, 1, dark);
        const shift = (ry / 4) % 2 === 0 ? 4 : 0;
        for (let sx = shift; sx < 16; sx += 8) {
          px(ctx, ox, oy, u, sx, ry + 1, 1, 3, INK);
        }
      }
      break;
    }

    case 'house_wall': {
      // Medieval timber-framed village house wall with crisp outlined window
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#e7dec8');
      px(ctx, ox, oy, u, 0, 0, 16, 1, INK);
      px(ctx, ox, oy, u, 0, 14, 16, 2, '#64748b'); // stone foundation
      px(ctx, ox, oy, u, 0, 13, 16, 1, INK);
      // Timber beams
      px(ctx, ox, oy, u, 0, 0, 2, 14, '#5c3a21');
      px(ctx, ox, oy, u, 14, 0, 2, 14, '#5c3a21');
      px(ctx, ox, oy, u, 2, 0, 1, 14, INK);
      px(ctx, ox, oy, u, 13, 0, 1, 14, INK);
      // Framed window with glowing interior pane
      px(ctx, ox, oy, u, 4, 3, 8, 8, INK);
      px(ctx, ox, oy, u, 5, 4, 6, 6, '#38bdf8');
      px(ctx, ox, oy, u, 5, 4, 3, 3, '#bae6fd');
      px(ctx, ox, oy, u, 7, 4, 2, 6, '#5c3a21');
      px(ctx, ox, oy, u, 5, 6, 6, 2, '#5c3a21');
      break;
    }

    case 'house_door': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#e7dec8');
      px(ctx, ox, oy, u, 0, 0, 16, 1, INK);
      px(ctx, ox, oy, u, 3, 2, 10, 14, INK);
      px(ctx, ox, oy, u, 4, 3, 8, 12, '#784724');
      px(ctx, ox, oy, u, 5, 4, 6, 10, '#965a2e');
      px(ctx, ox, oy, u, 7, 4, 1, 10, '#593317');
      px(ctx, ox, oy, u, 10, 9, 1, 2, '#facc15'); // brass doorknob
      break;
    }

    case 'fence': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#5ea844');
      px(ctx, ox, oy, u, 0, 5, 16, 3, INK);
      px(ctx, ox, oy, u, 0, 10, 16, 3, INK);
      px(ctx, ox, oy, u, 0, 6, 16, 1, '#c48d55');
      px(ctx, ox, oy, u, 0, 11, 16, 1, '#a6723e');
      // Posts
      px(ctx, ox, oy, u, 2, 3, 4, 11, INK);
      px(ctx, ox, oy, u, 10, 3, 4, 11, INK);
      px(ctx, ox, oy, u, 3, 4, 2, 9, '#d69f63');
      px(ctx, ox, oy, u, 11, 4, 2, 9, '#d69f63');
      break;
    }

    case 'water': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#1e69b8');
      const shift = Math.floor(frame / 16) % 4;
      px(ctx, ox, oy, u, 0, 0, 16, 2, '#175294');
      px(ctx, ox, oy, u, (1 + shift) % 12, 4, 5, 1, '#93c5fd');
      px(ctx, ox, oy, u, (2 + shift) % 12, 5, 3, 1, '#dbeafe');
      px(ctx, ox, oy, u, (8 + shift) % 11, 10, 5, 1, '#93c5fd');
      px(ctx, ox, oy, u, (9 + shift) % 11, 11, 3, 1, '#dbeafe');
      break;
    }

    case 'bridge': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#1e69b8');
      px(ctx, ox, oy, u, 0, 1, 16, 14, INK);
      px(ctx, ox, oy, u, 0, 2, 16, 12, '#a16838');
      for (let bx = 0; bx < 16; bx += 4) {
        px(ctx, ox, oy, u, bx, 2, 1, 12, INK);
        px(ctx, ox, oy, u, bx + 1, 3, 2, 10, '#c2834c');
      }
      px(ctx, ox, oy, u, 0, 2, 16, 2, '#784822');
      px(ctx, ox, oy, u, 0, 12, 16, 2, '#784822');
      break;
    }

    case 'stone_floor': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#434b5c');
      px(ctx, ox, oy, u, 0, 0, 16, 1, '#1e232d');
      px(ctx, ox, oy, u, 0, 8, 16, 1, '#1e232d');
      px(ctx, ox, oy, u, 8, 0, 1, 8, '#1e232d');
      px(ctx, ox, oy, u, 4, 8, 1, 8, '#1e232d');
      px(ctx, ox, oy, u, 1, 1, 6, 1, '#5d677d');
      px(ctx, ox, oy, u, 9, 1, 6, 1, '#5d677d');
      px(ctx, ox, oy, u, 5, 9, 6, 1, '#5d677d');
      if (hash === 3) {
        px(ctx, ox, oy, u, 11, 4, 2, 2, '#1e232d');
      }
      break;
    }

    case 'stone_wall': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, INK);
      px(ctx, ox, oy, u, 1, 1, 6, 5, '#4b5569');
      px(ctx, ox, oy, u, 1, 1, 6, 1, '#7c8aa6');
      px(ctx, ox, oy, u, 1, 2, 1, 4, '#606d85');
      px(ctx, ox, oy, u, 8, 1, 7, 5, '#414a5c');
      px(ctx, ox, oy, u, 8, 1, 7, 1, '#6a7891');
      px(ctx, ox, oy, u, 1, 7, 3, 4, '#363e4f');
      px(ctx, ox, oy, u, 5, 7, 7, 4, '#465063');
      px(ctx, ox, oy, u, 5, 7, 7, 1, '#66738c');
      px(ctx, ox, oy, u, 13, 7, 2, 4, '#363e4f');
      px(ctx, ox, oy, u, 1, 12, 14, 3, '#252b38');
      // Subtle weathered cracks & moss flecks
      if (hash % 4 === 0) {
        px(ctx, ox, oy, u, 2, 5, 3, 2, '#3d742b');
        px(ctx, ox, oy, u, 3, 5, 1, 1, '#78c456');
      } else if (hash % 5 === 1) {
        px(ctx, ox, oy, u, 10, 3, 1, 2, INK);
        px(ctx, ox, oy, u, 11, 4, 1, 1, INK);
      }
      break;
    }

    case 'torch_wall': {
      drawTile(ctx, 'stone_wall', tx, ty, tileSize, frame);
      const flick = Math.floor(frame / 7) % 2;
      // Bracket
      px(ctx, ox, oy, u, 6, 8, 4, 6, INK);
      px(ctx, ox, oy, u, 7, 9, 2, 4, '#784822');
      // Flame with crisp silhouette
      px(ctx, ox, oy, u, 5, 3 + flick, 6, 6, INK);
      px(ctx, ox, oy, u, 6, 4 + flick, 4, 4, '#ea580c');
      px(ctx, ox, oy, u, 7, 3 + (1 - flick), 2, 4, '#facc15');
      px(ctx, ox, oy, u, 7, 5, 2, 2, '#fef9c3');
      break;
    }

    case 'wood_floor': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#9c6a40');
      for (let wy = 0; wy < 16; wy += 4) {
        px(ctx, ox, oy, u, 0, wy, 16, 1, '#4f321b');
        px(ctx, ox, oy, u, 0, wy + 1, 16, 1, '#b88050');
      }
      px(ctx, ox, oy, u, 5, 0, 1, 4, '#4f321b');
      px(ctx, ox, oy, u, 11, 4, 1, 4, '#4f321b');
      px(ctx, ox, oy, u, 3, 8, 1, 4, '#4f321b');
      px(ctx, ox, oy, u, 9, 12, 1, 4, '#4f321b');
      break;
    }

    case 'carpet': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, INK);
      px(ctx, ox, oy, u, 1, 1, 14, 14, '#b91c1c');
      px(ctx, ox, oy, u, 2, 2, 12, 12, '#eab308');
      px(ctx, ox, oy, u, 3, 3, 10, 10, '#991b1b');
      px(ctx, ox, oy, u, 6, 6, 4, 4, '#facc15');
      break;
    }

    case 'swamp_floor': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#3b5739');
      px(ctx, ox, oy, u, 2, 3, 5, 3, '#2c422a');
      px(ctx, ox, oy, u, 3, 4, 3, 1, '#4d7047');
      px(ctx, ox, oy, u, 10, 10, 4, 3, '#2c422a');
      if (hash % 3 === 0) {
        px(ctx, ox, oy, u, 7, 7, 3, 3, INK);
        px(ctx, ox, oy, u, 8, 8, 1, 1, '#84cc16');
      }
      break;
    }

    case 'swamp_water': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#234a2d');
      const bubble = Math.floor(frame / 20 + hash) % 3;
      px(ctx, ox, oy, u, 2, 5, 5, 2, '#3c7a43');
      px(ctx, ox, oy, u, 9, 11, 5, 2, '#17331f');
      if (bubble === 0) {
        px(ctx, ox, oy, u, 9, 3, 4, 4, INK);
        px(ctx, ox, oy, u, 10, 4, 2, 2, '#a3e635');
      }
      break;
    }

    case 'obsidian_floor': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#2b2433');
      px(ctx, ox, oy, u, 0, 0, 16, 1, INK);
      px(ctx, ox, oy, u, 0, 8, 16, 1, INK);
      px(ctx, ox, oy, u, 8, 0, 1, 8, INK);
      px(ctx, ox, oy, u, 1, 1, 6, 1, '#43384f');
      px(ctx, ox, oy, u, 9, 1, 6, 1, '#43384f');
      if (hash === 4 || hash === 10) {
        px(ctx, ox, oy, u, 10, 11, 4, 1, '#ea580c');
        px(ctx, ox, oy, u, 11, 11, 2, 1, '#facc15');
      }
      break;
    }

    case 'obsidian_wall': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, INK);
      px(ctx, ox, oy, u, 1, 1, 6, 5, '#3b2e4a');
      px(ctx, ox, oy, u, 1, 1, 6, 1, '#5e4b73');
      px(ctx, ox, oy, u, 8, 1, 7, 5, '#322640');
      px(ctx, ox, oy, u, 8, 1, 7, 1, '#524166');
      px(ctx, ox, oy, u, 1, 7, 14, 5, '#251c30');
      px(ctx, ox, oy, u, 2, 13, 12, 2, '#1a1324');
      break;
    }

    case 'lava': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#b91c1c');
      const pulse = Math.floor(frame / 14 + hash) % 3;
      px(ctx, ox, oy, u, 0, 0, 16, 1, '#7f1d1d');
      px(ctx, ox, oy, u, 2 + pulse, 3, 6, 3, '#ea580c');
      px(ctx, ox, oy, u, 3 + pulse, 4, 4, 1, '#facc15');
      px(ctx, ox, oy, u, 8 - pulse, 10, 6, 3, '#f97316');
      px(ctx, ox, oy, u, 9 - pulse, 11, 3, 1, '#fef08a');
      break;
    }

    case 'portal': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#2b3240');
      const pulse = Math.floor(frame / 10) % 2;
      px(ctx, ox, oy, u, 1, 1, 14, 14, INK);
      px(ctx, ox, oy, u, 2, 2, 12, 12, '#1d4ed8');
      px(ctx, ox, oy, u, 3, 3, 10, 10, pulse ? '#38bdf8' : '#2563eb');
      px(ctx, ox, oy, u, 5, 5, 6, 6, pulse ? '#e0f2fe' : '#93c5fd');
      px(ctx, ox, oy, u, 7, 7, 2, 2, '#ffffff');
      break;
    }

    case 'campfire': {
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#8f98a6');
      // Stone ring
      px(ctx, ox, oy, u, 2, 9, 12, 6, INK);
      px(ctx, ox, oy, u, 3, 10, 10, 4, '#64748b');
      px(ctx, ox, oy, u, 4, 10, 8, 3, '#5c3820');
      const f = Math.floor(frame / 7) % 2;
      px(ctx, ox, oy, u, 4, 3 + f, 8, 7, INK);
      px(ctx, ox, oy, u, 5, 4 + f, 6, 6, '#ea580c');
      px(ctx, ox, oy, u, 6, 3 + (1 - f), 4, 5, '#facc15');
      px(ctx, ox, oy, u, 7, 5, 2, 3, '#fef9c3');
      break;
    }

    case 'locked_gate': {
      // Heavy wrought-iron barred gate with glowing arcane rune lock
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#2a303d');
      px(ctx, ox, oy, u, 0, 0, 16, 2, INK);
      px(ctx, ox, oy, u, 0, 14, 16, 2, INK);
      for (let gx = 1; gx < 16; gx += 3) {
        px(ctx, ox, oy, u, gx, 0, 2, 16, INK);
        px(ctx, ox, oy, u, gx, 1, 1, 14, '#64748b');
      }
      px(ctx, ox, oy, u, 0, 6, 16, 4, INK);
      px(ctx, ox, oy, u, 0, 7, 16, 2, '#475569');
      // Glowing seal padlock in center
      const gPulse = Math.floor(frame / 14) % 2;
      px(ctx, ox, oy, u, 5, 5, 6, 6, INK);
      px(ctx, ox, oy, u, 6, 6, 4, 4, gPulse ? '#f59e0b' : '#d97706');
      px(ctx, ox, oy, u, 7, 7, 2, 2, '#fef08a');
      break;
    }

    case 'ruins_floor': {
      // Cracked starlit observatory marble mosaic
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#647082');
      px(ctx, ox, oy, u, 0, 0, 16, 1, '#313947');
      px(ctx, ox, oy, u, 0, 0, 1, 16, '#313947');
      px(ctx, ox, oy, u, 1, 1, 14, 1, '#8b99ad');
      px(ctx, ox, oy, u, 2, 2, 12, 12, '#576375');
      if (hash % 4 === 0) {
        px(ctx, ox, oy, u, 6, 6, 4, 4, '#7a889e');
        px(ctx, ox, oy, u, 7, 7, 2, 2, '#cbd5e1');
      } else if (hash % 3 === 0) {
        // Vine & crack detail
        px(ctx, ox, oy, u, 10, 10, 4, 3, '#3b6e35');
        px(ctx, ox, oy, u, 11, 11, 2, 1, '#68b352');
      }
      break;
    }

    case 'ruins_pillar': {
      // Ancient fluted marble column with cast shadow
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#576375');
      px(ctx, ox, oy, u, 3, 13, 11, 3, '#252c38');
      px(ctx, ox, oy, u, 2, 1, 12, 13, INK);
      px(ctx, ox, oy, u, 3, 2, 10, 2, '#cbd5e1'); // capital
      px(ctx, ox, oy, u, 4, 4, 8, 8, '#94a3b8');
      px(ctx, ox, oy, u, 5, 4, 2, 8, '#e2e8f0');
      px(ctx, ox, oy, u, 9, 4, 2, 8, '#64748b');
      px(ctx, ox, oy, u, 3, 11, 10, 2, '#cbd5e1'); // base
      px(ctx, ox, oy, u, 7, 6, 2, 2, '#38bdf8'); // carved star glyph
      break;
    }

    case 'mine_floor': {
      // Dwarven slate & gravel cavern floor
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#3b3634');
      px(ctx, ox, oy, u, 2, 3, 4, 2, '#4d4744');
      px(ctx, ox, oy, u, 9, 10, 4, 2, '#2b2624');
      if (hash % 4 === 0) {
        px(ctx, ox, oy, u, 11, 4, 2, 2, '#a78bfa'); // crystal shard fleck
        px(ctx, ox, oy, u, 12, 4, 1, 1, '#ede9fe');
      } else if (hash % 3 === 1) {
        px(ctx, ox, oy, u, 4, 11, 2, 1, '#6b635e');
      }
      break;
    }

    case 'mine_rail': {
      // Dwarven wooden ties + steel rails over mine floor
      drawTile(ctx, 'mine_floor', tx, ty, tileSize, frame);
      for (let ry = 1; ry < 16; ry += 4) {
        px(ctx, ox, oy, u, 2, ry, 12, 2, '#5c3a21');
        px(ctx, ox, oy, u, 2, ry, 12, 1, '#7c5130');
      }
      px(ctx, ox, oy, u, 3, 0, 2, 16, INK);
      px(ctx, ox, oy, u, 4, 0, 1, 16, '#cbd5e1');
      px(ctx, ox, oy, u, 11, 0, 2, 16, INK);
      px(ctx, ox, oy, u, 12, 0, 1, 16, '#cbd5e1');
      break;
    }

    case 'crystal_wall': {
      // Dark cavern rock with shimmering amethyst & cyan crystals
      px(ctx, ox, oy, u, 0, 0, 16, 16, INK);
      px(ctx, ox, oy, u, 1, 1, 14, 14, '#29242e');
      px(ctx, ox, oy, u, 2, 2, 12, 6, '#3d3545');
      const glint = Math.floor(frame / 18 + hash) % 3 === 0;
      // Crystal cluster
      px(ctx, ox, oy, u, 3, 4, 4, 7, INK);
      px(ctx, ox, oy, u, 4, 5, 2, 5, '#8b5cf6');
      px(ctx, ox, oy, u, 4, 5, 1, 3, glint ? '#f5f3ff' : '#c4b5fd');
      px(ctx, ox, oy, u, 8, 3, 5, 8, INK);
      px(ctx, ox, oy, u, 9, 4, 3, 6, '#06b6d4');
      px(ctx, ox, oy, u, 10, 4, 1, 4, glint ? '#ecfeff' : '#67e8f9');
      break;
    }

    case 'sanctuary_floor': {
      // Luminous Submerged Sanctuary turquoise/ivory stone tiles
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#2d5c6b');
      px(ctx, ox, oy, u, 0, 0, 16, 1, '#183742');
      px(ctx, ox, oy, u, 0, 0, 1, 16, '#183742');
      px(ctx, ox, oy, u, 1, 1, 14, 14, '#3a7587');
      px(ctx, ox, oy, u, 2, 2, 12, 1, '#67b3c9');
      const ripple = Math.floor(frame / 22 + hash) % 2;
      if (hash % 3 === 0) {
        px(ctx, ox, oy, u, 4 + ripple, 8, 5, 1, '#a5f3fc');
      }
      break;
    }

    case 'rune_tile': {
      // Glowing arcane puzzle floor sigil
      px(ctx, ox, oy, u, 0, 0, 16, 16, '#3b4354');
      const pulse = Math.floor(frame / 14) % 2;
      px(ctx, ox, oy, u, 1, 1, 14, 14, INK);
      px(ctx, ox, oy, u, 2, 2, 12, 12, '#1e293b');
      px(ctx, ox, oy, u, 4, 4, 8, 8, pulse ? '#38bdf8' : '#818cf8');
      px(ctx, ox, oy, u, 6, 6, 4, 4, '#e0f2fe');
      break;
    }
  }
}

// --- Crisp 16x16 Game Boy Color Hero Sprites with Bold Black Outlines ---

const HERO_DOWN_MATRIX = [
  '....KKKKKKKK....',
  '...KHHHHHHHHK...',
  '..KHKKKKKKKKHK..',
  '..KKSSSSSSSSKK..',
  '..KSEESSSSEESK..',
  '..KKSSSSSSSSKK..',
  '...KCCCCCCCCK...',
  '..KCCAAAAAACCW..',
  '..KSCAAAAAACCW..',
  '..KSCBTTTTBCCW..',
  '..KSCAAAAAAKKW..',
  '...KKCCCCCCKK...',
  '....KBBKKBBK....',
  '....KBBKKBBK....',
  '....KKKKKKKK....',
  '................',
];

const HERO_UP_MATRIX = [
  '....KKKKKKKK....',
  '...KHHHHHHHHK...',
  '..KHHHHHHHHHHK..',
  '..KHHHHHHHHHHK..',
  '..KHHHHHHHHHHK..',
  '...KHHHHHHHHK...',
  '...KCCCCCCCCK...',
  '..KCCCCCCCCCCW..',
  '..KCCCCCCCCCCW..',
  '..KCCCTTTTCCCW..',
  '..KCCCCCCCCKKW..',
  '...KKCCCCCCKK...',
  '....KBBKKBBK....',
  '....KBBKKBBK....',
  '....KKKKKKKK....',
  '................',
];

const HERO_RIGHT_MATRIX = [
  '....KKKKKKKK....',
  '...KHHHHHHHHK...',
  '..KHHHKKKKKKHK..',
  '..KHHSSSSSSSK...',
  '..KHHSSSSSEESK..',
  '...KKSSSSSSSK...',
  '...KCCCCCCCCK...',
  '..KCCCAAAAACCK..',
  '..KCCCAAAAACCW..',
  '..KCCBTTTTBCCW..',
  '..KCCCAAAAAKKW..',
  '...KKCCCCCCKK...',
  '....KBBKKBBK....',
  '....KBBKKBBK....',
  '....KKKKKKKK....',
  '................',
];

export function drawHero(
  ctx: CanvasRenderingContext2D,
  ox: number,
  oy: number,
  size: number,
  vocation: VocationId,
  facing: Direction,
  walkStep: number
) {
  const u = size / 16;
  const bob = walkStep % 2 === 1 ? -1 : 0;

  // Ground shadow
  px(ctx, ox, oy, u, 3, 14, 10, 2, 'rgba(0,0,0,0.42)');

  const palette: Record<string, string> =
    vocation === 'knight'
      ? {
          K: INK,
          H: '#cbd5e1',
          S: '#f6cfa6',
          E: '#0f172a',
          C: '#dc2626',
          A: '#94a3b8',
          T: '#facc15',
          B: '#475569',
          W: '#e2e8f0',
        }
      : vocation === 'paladin'
      ? {
          K: INK,
          H: '#d97706',
          S: '#f6cfa6',
          E: '#0f172a',
          C: '#15803d',
          A: '#e2e8f0',
          T: '#facc15',
          B: '#713f12',
          W: '#ca8a04',
        }
      : {
          K: INK,
          H: '#4338ca',
          S: '#f6cfa6',
          E: '#0f172a',
          C: '#312e81',
          A: '#6366f1',
          T: '#38bdf8',
          B: '#1e1b4b',
          W: '#38bdf8',
        };

  let matrix = HERO_DOWN_MATRIX;
  if (facing === 'up') matrix = HERO_UP_MATRIX;
  else if (facing === 'right') matrix = HERO_RIGHT_MATRIX;
  else if (facing === 'left') {
    matrix = HERO_RIGHT_MATRIX.map((row) => row.split('').reverse().join(''));
  }

  drawMatrix(ctx, ox, oy, size, matrix, palette, bob);

  // Vocation crest/weapon highlight with crisp dark outline
  if (vocation === 'knight') {
    px(ctx, ox, oy + bob * u, u, 6, 0, 4, 2, '#ef4444'); // crimson plume
    px(ctx, ox, oy + bob * u, u, 13, 3, 3, 9, INK);
    px(ctx, ox, oy + bob * u, u, 14, 4, 1, 7, '#f8fafc');
    px(ctx, ox, oy + bob * u, u, 13, 9, 3, 1, '#facc15');
  } else if (vocation === 'sorcerer') {
    px(ctx, ox, oy + bob * u, u, 5, 0, 6, 2, '#4f46e5'); // pointed hat
    px(ctx, ox, oy + bob * u, u, 13, 2, 3, 4, INK);
    px(ctx, ox, oy + bob * u, u, 14, 3, 1, 2, '#7dd3fc');
  } else {
    px(ctx, ox, oy + bob * u, u, 13, 4, 3, 8, INK);
    px(ctx, ox, oy + bob * u, u, 14, 5, 1, 6, '#facc15');
  }
}

// --- High-Definition Outlined 16x16 GBC Sprites for Monsters, Story NPCs & Objects ---

const SPRITE_ATLAS: Record<string, { rows: string[]; palette: Record<string, string> }> = {
  // Story & Town NPCs
  healer: {
    rows: [
      '....KKKKKKKK....',
      '...KYYYYYYYYK...',
      '..KYKKKKKKKKYK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '...KSSSSSSSSK...',
      '..KKWWWWWWWWKK..',
      '.KWWWCWWWWCWWWK.',
      '.KWWWCWWWWCWWWK.',
      '.KWWCCCCCCCCWWK.',
      '..KWWWCWWCWWWK..',
      '..KWWWWWWWWWWK..',
      '...KWWWWWWWWK...',
      '....KKK..KKK....',
      '................',
      '................',
    ],
    palette: { K: INK, Y: '#fde047', S: '#f6cfa6', E: '#0f172a', W: '#f8fafc', C: '#38bdf8' },
  },
  merchant: {
    rows: [
      '....KKKKKKKK....',
      '...KGGGGGGGGK...',
      '..KGKKKKKKKKGK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '..KKSSGGGGSSKK..',
      '..KBBBBBBBBBBK..',
      '.KBBBOOOOOOBBKK.',
      '.KBBBOOOOOOBBHK.',
      '.KBBBOOOOOOBBHK.',
      '..KBBBBBBBBBBK..',
      '...KBBBBBBBBK...',
      '....KDDKKDDK....',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#64748b', S: '#eab68a', E: '#0f172a', B: '#78350f', O: '#f59e0b', H: '#cbd5e1', D: '#3b2416' },
  },
  aldric: {
    rows: [
      '.....KKRRKK.....',
      '...KKGGGGGGKK...',
      '..KGGKKKKKKGGK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '...KSSGGGGSSK...',
      '..KRRRRRRRRRRK..',
      '.KRRGGGGGGGGRRK.',
      '.KRRGGYYYYGGRRK.',
      '.KRRGGGGGGGGRRK.',
      '..KRRGGGGGGKKK..',
      '...KRRRRRRRRK...',
      '....KGGKKGGK....',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    palette: { K: INK, R: '#b91c1c', G: '#94a3b8', S: '#f6cfa6', E: '#0f172a', Y: '#facc15' },
  },
  kael: {
    rows: [
      '....KKKKKKKK....',
      '...KGGGGGGGGK...',
      '..KGGKKKKKKGGK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '...KSSSSSSSSK...',
      '..KGGGGGGGGGGK..',
      '.KGGGBBBBBBGGGK.',
      '.KGGGBYYYYBGGGK.',
      '.KGGGBBBBBBGGGK.',
      '..KGGGGGGGGGGK..',
      '...KBBBBBBBBK...',
      '....KBBKKBBK....',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#15803d', S: '#f6cfa6', E: '#0f172a', B: '#784822', Y: '#facc15' },
  },
  selene: {
    rows: [
      '....KKKKKKKK....',
      '...KCCCCCCCCK...',
      '..KCCWWWWWWCCK..',
      '..KCWCCCCCCWCK..',
      '..KCWCEWWECWCK..',
      '...KCWWWWWWCK...',
      '..KCCCCCCCCCCK..',
      '.KCCWWWWWWWWCCK.',
      '.KCCWCCCCCCWCCK.',
      '.KCCWWWWWWWWCCK.',
      '..KCCWWCCWWCCK..',
      '..KCCW.CC.WCCK..',
      '...KK..KK..KK...',
      '................',
      '................',
      '................',
    ],
    palette: { K: '#1e1b4b', C: '#818cf8', W: '#e0e7ff', E: '#38bdf8' },
  },
  orin: {
    rows: [
      '....KKKKKKKK....',
      '...KPPPPPPPPK...',
      '..KPTTTTTTTTPK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '...KSSWWWWSSK...',
      '..KPPPPPPPPPPK..',
      '.KPPPGPPPPPPPK..',
      '.KPPGGGPPPYYPK..',
      '.KPPPGPPPPPPPK..',
      '..KPPPPPPPPPPK..',
      '...KPPPPPPPPK...',
      '....KBBKKBBK....',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    palette: { K: INK, P: '#0f766e', T: '#2dd4bf', S: '#eab68a', E: '#0f172a', W: '#e2e8f0', G: '#4ade80', Y: '#facc15', B: '#3b2416' },
  },
  malakor: {
    rows: [
      '.....KKKKKK.....',
      '....KBBBBBBK....',
      '...KBBBBBBBBK...',
      '..KBBYYYYYYBBK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '...KSSWWWWSSK...',
      '..KBBWWWWWWBBK..',
      '.KBBBYYYYYYBBBK.',
      '.KBBBBWWWWBBBBK.',
      '..KBBBBBBBBBBK..',
      '..KBBBBBBBBBBK..',
      '...KBBBBBBBBK...',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    palette: { K: INK, B: '#3730a3', Y: '#facc15', S: '#f6cfa6', E: '#38bdf8', W: '#f1f5f9' },
  },
  crown: {
    rows: [
      '................',
      '................',
      '..KK...KK...KK..',
      '.KYYK.KYYK.KYYK.',
      '.KYYKKYYYYKKYYK.',
      '.KYYYYYYYYYYYYK.',
      '.KYGGYYBBYYRRYK.',
      '.KYGGYYBBYYRRYK.',
      '.KYYYYYYYYYYYYK.',
      '.KOOOOOOOOOOOOK.',
      '..KKKKKKKKKKKK..',
      '................',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, Y: '#facc15', O: '#ca8a04', G: '#22c55e', B: '#38bdf8', R: '#ef4444' },
  },
  lore_stone: {
    rows: [
      '.....KKKKKK.....',
      '...KKGGGGGGKK...',
      '..KGGLLLLLLGGK..',
      '..KGLCCCCCCLGK..',
      '..KGGLLLLLLGGK..',
      '..KGLCCGGCCLGK..',
      '..KGGLLLLLLGGK..',
      '..KGLCCCCCCLGK..',
      '..KGGLLLLLLGGK..',
      '..KGGGGGGGGGGK..',
      '.KGGDDDDDDDDGGK.',
      '.KDDDDDDDDDDDDK.',
      '.KKKKKKKKKKKKKK.',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#64748b', L: '#94a3b8', D: '#334155', C: '#38bdf8' },
  },

  // Monsters (Crisp GBC Outlined Pixel Art!)
  rat: {
    rows: [
      '................',
      '................',
      '................',
      '..KKK....KKK....',
      '.KPPPK..KPPPK...',
      '.KPGGKKKKGGPK...',
      '..KKGGGGGGGGKK..',
      '..KGRGLLLLGGGGK.',
      '.KGGGGLLLLGGGGKK',
      '.KGGGGGGGGGGGGKP',
      '..KGGDDDDDDGGKPP',
      '...KKKDDDDKKK..K',
      '....KK....KK....',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#78716c', L: '#a8a29e', D: '#57534e', P: '#f472b6', R: '#ef4444' },
  },
  slime: {
    rows: [
      '................',
      '................',
      '.....KKKKKK.....',
      '...KKLLLLLLKK...',
      '..KLLWWLLLLGGK..',
      '.KLLWWLLLLGGGGK.',
      '.KLLLLLLGGGGGGK.',
      '.KLLKKLLGGKKGGK.',
      '.KLLKKLLGGKKGGK.',
      '.KLLLLGGGGGGGGK.',
      '.KGGGGGGDDDDGGK.',
      '..KGGDDDDDDDDK..',
      '...KKKKKKKKKK...',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, L: '#4ade80', G: '#22c55e', D: '#15803d', W: '#dcfce7' },
  },
  goblin: {
    rows: [
      '....KKKKKKKK....',
      '...KGGGGGGGGK...',
      '.KKGGLLLLLLGGKK.',
      'KGGGGLGGGGGLGGGK',
      '.KKGGYYGGYYGGKK.',
      '...KGGGGGGGGK...',
      '...KKGWWWWGKK...',
      '..KBBBBBBBBBBK..',
      '.KBBBBOOOOBBBKK.',
      '.KGBBBOOOOBBGWK.',
      '..KBBBBBBBBBKWK.',
      '...KBBBBBBBBKWK.',
      '...KGGK..KGGKK..',
      '...KKKK..KKKK...',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#65a30d', L: '#84cc16', Y: '#facc15', W: '#e2e8f0', B: '#713f12', O: '#a16207' },
  },
  wolf: {
    rows: [
      '..KK....KK......',
      '.KLLK..KLLK.....',
      '.KLGGKKGGLK.....',
      '.KGGGGGGGGKK....',
      'KGRGLLGGRGGGK...',
      'KGGGGGGGGGGGGK..',
      '.KKGGGGLLLLGGGK.',
      '..KGGGGLLLLGGGGK',
      '..KGGGEEEEEEGGGK',
      '..KGGDDDDDDDDGGK',
      '..KGGK.KKKK.KGGK',
      '..KGGK......KGGK',
      '..KKKK......KKKK',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#64748b', L: '#cbd5e1', D: '#334155', R: '#ef4444', E: '#22c55e' },
  },
  skeleton: {
    rows: [
      '....KKKKKKKK....',
      '...KWWWWWWWWK...',
      '..KWWWWWWWWWWK..',
      '..KWWKKWWKKWWK..',
      '..KWWKKWWKKWWK..',
      '...KWWWKKWWWK...',
      '....KWWWWWWK....',
      '..KKWWWWWWWWKK..',
      '.KWWKWWKKWWKWWK.',
      '.KWWKWWWWWWKWKK.',
      '..KKKWWKKWWKWK..',
      '....KWWWWWWKWK..',
      '....KWWKKWWKK...',
      '....KWWKKWWK....',
      '....KKKKKKKK....',
      '................',
    ],
    palette: { K: INK, W: '#f1f5f9' },
  },
  ghoul: {
    rows: [
      '....KKKKKKKK....',
      '...KGGGGGGGGK...',
      '..KGGLLLLLLGGK..',
      '..KGLRRGGRRLGK..',
      '..KGGLLLLLLGGK..',
      '...KGGKKKKGGK...',
      '.KKGGGGGGGGGGKK.',
      'KGGKDDDDDDDDKGGK',
      'KGGKDDGGGGDDKGGK',
      '.KKKDDDDDDDDKKK.',
      '...KDDDDDDDDK...',
      '...KDDKKKKDDK...',
      '...KGGK..KGGK...',
      '...KKKK..KKKK...',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#6b9080', L: '#a4c3b2', D: '#3f5e4d', R: '#ef4444' },
  },
  necromancer: {
    rows: [
      '....KKKKKKKK....',
      '...KPPPPPPPPK...',
      '..KPPDDDDDDPPK..',
      '..KPDDKKKKDDPK..',
      '..KPDKVVKKVKPK..',
      '...KPDDDDDDPK...',
      '..KPPPPPPPPPPKK.',
      '.KPPPBBBBBBPPKVK',
      '.KPPPBBVVBBPPKVK',
      '.KPPPBBBBBBPPKGK',
      '..KPPPPPPPPPPKGK',
      '..KPPPPPPPPPPKGK',
      '..KPPDDDDDDPPKK.',
      '...KKKKKKKKKK...',
      '................',
      '................',
    ],
    palette: { K: INK, P: '#581c87', D: '#1e1b4b', B: '#3b0764', V: '#c084fc', G: '#94a3b8' },
  },
  troll: {
    rows: [
      '...KKKKKKKKKK...',
      '..KGGGGGGGGGGK..',
      '.KGGLLLLLLLLGGK.',
      '.KGLYYGGGGYYLGK.',
      '.KGGGGGGGGGGGGK.',
      '..KGGWWGGWWGGK..',
      '.KGGGGGGGGGGGGKK',
      'KGGGDDDDDDDDGGKB',
      'KGGGDDDDDDDDGGKB',
      'KGGGDDDDDDDDGGKB',
      '.KGGGGGGGGGGGGKB',
      '..KGGGKKKKGGGK.K',
      '..KGGGK..KGGGK..',
      '..KKKKK..KKKKK..',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#4d7c0f', L: '#65a30d', D: '#365314', Y: '#facc15', W: '#fef9c3', B: '#78350f' },
  },
  spider: {
    rows: [
      '................',
      'KK....KKKK....KK',
      '.KK.KKPPPPKK.KK.',
      '..KKPPDDDDPPKK..',
      'KK.KPPDRRDPPK.KK',
      '.KKKPPRRRRPPKKK.',
      '..KKPPDDDDPPKK..',
      'KK.KPPPPPPPPK.KK',
      '.KK.KPPDDPPK.KK.',
      '..KK.KPPPPK.KK..',
      '.KK...KKKK...KK.',
      'KK............KK',
      '................',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, P: '#312e81', D: '#1e1b4b', R: '#ef4444' },
  },
  dark_knight: {
    rows: [
      '....KKKKKKKK....',
      '...KDDDDDDDDK...',
      '..KDDGGGGGGDDK..',
      '..KDKRRRRRRKDK..',
      '..KDDGGGGGGDDK..',
      '...KDDDDDDDDK...',
      '..KDDDDDDDDDDKK.',
      '.KDDGGGGGGGGDKRK',
      '.KDDGGRRRRGGDKRK',
      '.KDDGGGGGGGGDKRK',
      '..KDDDDDDDDDDKRK',
      '...KDDDDDDDDKKK.',
      '...KDDK..KDDK...',
      '...KKKK..KKKK...',
      '................',
      '................',
    ],
    palette: { K: INK, D: '#1e293b', G: '#475569', R: '#dc2626' },
  },
  demon: {
    rows: [
      '.KK..........KK.',
      'KYYK.KKKKKK.KYYK',
      '.KYYKRRRRRRKYYK.',
      '..KKRRRRRRRRKK..',
      '..KRRYYRRYYRRK..',
      '..KRRRRRRRRRRK..',
      '.KRRRRWWWWWRRRK.',
      'KRRROOOOOOOORRRK',
      'KRRROOYYYYOORRRK',
      'KRRROOOOOOOORRRK',
      '.KRRRRRRRRRRRRK.',
      '..KRRRKKKKRRRK..',
      '..KRRRK..KRRRK..',
      '..KKKKK..KKKKK..',
      '................',
      '................',
    ],
    palette: { K: INK, R: '#dc2626', O: '#991b1b', Y: '#facc15', W: '#fef08a' },
  },
  dragon: {
    rows: [
      '.KK..KKKKKK..KK.',
      'KYYKKRRRRRRKKYYK',
      '.KKRRRRRRRRRRKK.',
      'KKKRRYYRRYYRRKKK',
      'KDDKRRRRRRRRKDDK',
      'KDDDRRYYYYRRDDDK',
      'KDDDRRYYYYRRDDDK',
      'KDDDRROOOORRDDDK',
      '.KDDKROOOORKDDK.',
      '..KKKRYYYYRKKK..',
      '...KRRYYYYRRK...',
      '...KRRRRRRRRK...',
      '..KRRKK..KKRRK..',
      '..KKKK....KKKK..',
      '................',
      '................',
    ],
    palette: { K: INK, R: '#dc2626', D: '#7f1d1d', O: '#ea580c', Y: '#facc15' },
  },

  // --- New NPCs, Rare Monsters & Interactive Investigation Props ---
  archivist: {
    rows: [
      '....KKKKKKKK....',
      '...KTTTTTTTTK...',
      '..KTTYYYYYYTTK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '...KSSGGGGSSK...',
      '..KTTTTTTTTTTKK.',
      '.KTTTPPPPPPTKYYK',
      '.KTTTPYYYYPTKYYK',
      '.KTTTPPPPPPTKYYK',
      '..KTTTTTTTTTTKK.',
      '...KTTTTTTTTK...',
      '....KBBKKBBK....',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    palette: { K: INK, T: '#1e3a8a', Y: '#facc15', S: '#f6cfa6', E: '#0f172a', G: '#cbd5e1', P: '#3b82f6', B: '#475569' },
  },
  forgemaster: {
    rows: [
      '...KKKKKKKKKK...',
      '..KGGGGGGGGGGK..',
      '..KGKKKKKKKKGK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '.KSSOOOOOOOOSSK.',
      '.KSOOOOOOOOOOSK.',
      '.KBBBOOOOOOBBBKK',
      '.KBBBBYYYYBBBBHK',
      '..KBBBBBBBBBBBHK',
      '...KBBBBBBBBKKK.',
      '...KDDKKKKDDK...',
      '...KKKK..KKKK...',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#94a3b8', S: '#eab68a', E: '#0f172a', O: '#ea580c', B: '#475569', Y: '#facc15', H: '#e2e8f0', D: '#1e293b' },
  },
  phantom_wolf: {
    rows: [
      '..KK....KK......',
      '.KWWK..KWWK.....',
      '.KWCCKKCCWK.....',
      '.KCCCCCCCCKK....',
      'KCWCWWCWWCCCK...',
      'KCCCCCCCCCCCCK..',
      '.KKCCCCWWWWCCCK.',
      '..KCCCCWWWWCCCCK',
      '..KCCCEEEEEECCCK',
      '..KCCDDDDDDDDCCK',
      '..KCCK.KKKK.KCCK',
      '..KCCK......KCCK',
      '..KKKK......KKKK',
      '................',
      '................',
      '................',
    ],
    palette: { K: '#0c192c', C: '#38bdf8', W: '#e0f2fe', D: '#0369a1', E: '#a5f3fc' },
  },
  astral_stalker: {
    rows: [
      '.....KKKKKK.....',
      '...KKPPPPPPKK...',
      '..KPPCCCCCCPPK..',
      '..KPCWWWWWWCPK..',
      '..KPCWYYYYWCPK..',
      '..KPCWWWWWWCPK..',
      '...KKCCCCCCKK...',
      '.KKPPCCCCCCPPKK.',
      'KPPCCYYYYYYCCPPK',
      '.KKPPCCCCCCPPKK.',
      '...KPPCCCCPPK...',
      '....KPP..PPK....',
      '....KK....KK....',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, P: '#312e81', C: '#6366f1', W: '#e0e7ff', Y: '#fde047' },
  },
  spectral_knight: {
    rows: [
      '....KKKKKKKK....',
      '...KCCCCCCCCK...',
      '..KCCWWWWWWCCK..',
      '..KCKBBBBBBKCK..',
      '..KCCWWWWWWCCK..',
      '...KCCCCCCCCK...',
      '..KCCCCCCCCCCKK.',
      '.KCCWWWWWWWWCKBK',
      '.KCCWWBBBBWWCKBK',
      '.KCCWWWWWWWWCKBK',
      '..KCCCCCCCCCCKBK',
      '...KCCCCCCCCKKK.',
      '...KCCK..KCCK...',
      '...KKKK..KKKK...',
      '................',
      '................',
    ],
    palette: { K: '#0f172a', C: '#0ea5e9', W: '#bae6fd', B: '#e0f2fe' },
  },
  mire_hydra: {
    rows: [
      '.KKK..KKKK..KKK.',
      'KGGGK.KGGK.KGGGK',
      'KGYGKKKYYKKKGYGK',
      '.KKGGKGGGGKGGKK.',
      '..KGGGGGGGGGGK..',
      '..KGGLLLLLLGGK..',
      '.KGGGLLLLLLGGGK.',
      '.KGGDDDDDDDDGGK.',
      '.KGGDDYYYYDDGGK.',
      '.KGGDDDDDDDDGGK.',
      '..KGGGGGGGGGGK..',
      '..KGGK.KK.KGGK..',
      '..KKKK....KKKK..',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#15803d', L: '#4ade80', D: '#14532d', Y: '#facc15' },
  },
  crystal_golem: {
    rows: [
      '...KKKKKKKKKK...',
      '..KGGPPPPPPGGK..',
      '.KGGPPCCCCPPGGK.',
      '.KGGKYYGGYYKGGK.',
      '.KGGGGGGGGGGGGK.',
      'KGGGGGPPPPGGGGGK',
      'KGGKKGCCCCGKKGGK',
      'KGGKGGGGGGGGKGGK',
      'KGGKGGCCCCGGKGGK',
      '.KKKGGGGGGGGKKK.',
      '...KGGGGGGGGK...',
      '...KGGKKKKGGK...',
      '...KGGK..KGGK...',
      '...KKKK..KKKK...',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#64748b', P: '#8b5cf6', C: '#22d3ee', Y: '#fef08a' },
  },
  amethyst_wyrm: {
    rows: [
      '.KK..KKKKKK..KK.',
      'KCCKKPPPPPPKKCCK',
      '.KKPPPPPPPPPPKK.',
      'KKKPPCCPPCCPPKKK',
      'KDDKPPPPPPPPKDDK',
      'KDDDPPCCCCPPDDDK',
      'KDDDPPCCCCPPDDDK',
      'KDDDPPLLLLPDDDK.',
      '.KDDKPLLLLPKDDK.',
      '..KKKPCCCCPKKK..',
      '...KPPCCCCPPK...',
      '...KPPPPPPPPK...',
      '..KPPKK..KKPPK..',
      '..KKKK....KKKK..',
      '................',
      '................',
    ],
    palette: { K: INK, P: '#7c3aed', D: '#4c1d95', L: '#a855f7', C: '#38bdf8' },
  },
  sanctuary_warden: {
    rows: [
      '.....KKKKKK.....',
      '...KKYYYYYYKK...',
      '..KYYCCCCCCYYK..',
      '..KYCKWWWWKCYK..',
      '..KYYCCCCCCYYK..',
      '...KKYYYYYYKK...',
      '..KCCCCCCCCCCKK.',
      '.KCCYYYYYYYYCKWK',
      '.KCCYYWWWWYYCKWK',
      '.KCCYYYYYYYYCKWK',
      '..KCCCCCCCCCCKWK',
      '...KCCCCCCCCKKK.',
      '...KYYK..KYYK...',
      '...KKKK..KKKK...',
      '................',
      '................',
    ],
    palette: { K: INK, Y: '#facc15', C: '#0891b2', W: '#e0f2fe' },
  },
  clue_note: {
    rows: [
      '................',
      '....KKKKKKKK....',
      '...KYYYYYYYYK...',
      '...KYWWWWWWYK...',
      '...KYWKKKKWYK...',
      '...KYWWWWWWYK...',
      '...KYWKKKWWYK...',
      '...KYWWWWWWYK...',
      '...KYWKKKKWYK...',
      '...KYWWWRRWYK...',
      '...KYWWWRRWYK...',
      '...KYYYYYYYYK...',
      '....KKKKKKKK....',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, Y: '#eab308', W: '#fef9c3', R: '#ef4444' },
  },
  puzzle_altar: {
    rows: [
      '................',
      '....KKKKKKKK....',
      '...KCCCCCCCCK...',
      '..KCCWWWWWWCCK..',
      '..KCWCCCCCCWCK..',
      '...KKCCCCCCKK...',
      '..KGGGGGGGGGGK..',
      '..KGGYYYYYYGGK..',
      '..KGGYCCCCYGGK..',
      '..KGGYYYYYYGGK..',
      '.KGGDDDDDDDDGGK.',
      '.KDDDDDDDDDDDDK.',
      '.KKKKKKKKKKKKKK.',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, C: '#38bdf8', W: '#e0f2fe', G: '#64748b', Y: '#facc15', D: '#334155' },
  },
  innkeeper: {
    rows: [
      '....KKKKKKKK....',
      '...KBBBBBBBBK...',
      '..KBKKKKKKKKBK..',
      '..KKSSSSSSSSKK..',
      '..KSEESSSSEESK..',
      '..KKSSBBBBSSKK..',
      '..KRRRRRRRRRRK..',
      '.KRRWWWWWWWWRRK.',
      '.KRRWYYYYYYWRRK.',
      '.KRRWWWWWWWWRRK.',
      '..KRRRRRRRRRRK..',
      '...KBBBBBBBBK...',
      '....KDDKKDDK....',
      '....KKKKKKKK....',
      '................',
      '................',
    ],
    palette: { K: INK, B: '#92400e', S: '#f6cfa6', E: '#0f172a', R: '#b45309', W: '#fef3c7', Y: '#facc15', D: '#451a03' },
  },
  forge_anvil: {
    rows: [
      '................',
      '.....KKOOOKK....',
      '....KOOYYYOOK...',
      '.....KKOOOKK....',
      '.KKKKKKKKKKKKKK.',
      'KGGGGGGGGGGGGGGK',
      'KGGLLLLLLLLLLGGK',
      '.KKGGGGGGGGGGKK.',
      '...KGGGGGGGGK...',
      '...KGGDDDDGGK...',
      '..KGGDDDDDDGGK..',
      '.KDDDDDDDDDDDDK.',
      '.KKKKKKKKKKKKKK.',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, O: '#f97316', Y: '#fde047', G: '#64748b', L: '#cbd5e1', D: '#334155' },
  },
  bounty_board: {
    rows: [
      '................',
      '.KKKKKKKKKKKKKK.',
      'KBBBBBBBBBBBBBBK',
      'KBWWWWBYYYYBWWBK',
      'KBWKKWBYKKYBWWBK',
      'KBWWWWBYYYYBWWBK',
      'KBBBBBBBBBBBBBBK',
      'KBYYYYBWWWWBYYBK',
      'KBYRRYBWKKWBYYBK',
      'KBYYYYBWWWWBYYBK',
      'KBBBBBBBBBBBBBBK',
      '..KBBK....KBBK..',
      '..KBBK....KBBK..',
      '..KKKK....KKKK..',
      '................',
      '................',
    ],
    palette: { K: INK, B: '#78350f', W: '#f8fafc', Y: '#fef08a', R: '#ef4444' },
  },
  alchemy_bench: {
    rows: [
      '................',
      '...KKK....KKK...',
      '..KGGGK..KCCCK..',
      '..KGLGK..KCWCK..',
      '..KGGGK..KCCCK..',
      '.KKKKKKKKKKKKKK.',
      'KBBBBBBBBBBBBBBK',
      'KBOOOOOOOOOOOOBK',
      'KBBBBBBBBBBBBBBK',
      '.KBBK......KBBK.',
      '.KBBK.KKKK.KBBK.',
      '.KBBK.KPPK.KBBK.',
      '.KKKK.KKKK.KKKK.',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, G: '#22c55e', L: '#bbf7d0', C: '#38bdf8', W: '#e0f2fe', B: '#78350f', O: '#b45309', P: '#a855f7' },
  },
  bed_rest: {
    rows: [
      '................',
      '.KKKKKKKKKKKKKK.',
      'KBBBBBBBBBBBBBBK',
      'KBWWWWWWWWWWWWBK',
      'KBWCCCCCCCCCCWBK',
      'KBWWWWWWWWWWWWBK',
      'KBRRRRRRRRRRRRBK',
      'KBRROOOOOOOORRBK',
      'KBRRRRRRRRRRRRBK',
      'KBRRRRRRRRRRRRBK',
      'KBBBBBBBBBBBBBBK',
      'KBBK........KBBK',
      'KKKK........KKKK',
      '................',
      '................',
      '................',
    ],
    palette: { K: INK, B: '#78350f', W: '#f8fafc', C: '#e2e8f0', R: '#b91c1c', O: '#facc15' },
  },
};

export function drawEntitySprite(
  ctx: CanvasRenderingContext2D,
  spriteKey: string,
  ox: number,
  oy: number,
  size: number,
  frame: number,
  used = false
) {
  const u = size / 16;
  const bob = Math.floor(frame / 20) % 2;

  // Ground shadow
  px(ctx, ox, oy, u, 3, 14, 10, 2, 'rgba(0,0,0,0.38)');

  if (spriteKey === 'sign') {
    px(ctx, ox, oy, u, 6, 9, 4, 6, INK);
    px(ctx, ox, oy, u, 7, 10, 2, 4, '#784822');
    px(ctx, ox, oy, u, 2, 2, 12, 8, INK);
    px(ctx, ox, oy, u, 3, 3, 10, 6, '#c48d55');
    px(ctx, ox, oy, u, 4, 4, 8, 1, '#5c3820');
    px(ctx, ox, oy, u, 4, 6, 6, 1, '#5c3820');
    return;
  }

  if (spriteKey === 'chest') {
    if (used) {
      px(ctx, ox, oy, u, 2, 3, 12, 11, INK);
      px(ctx, ox, oy, u, 3, 4, 10, 3, '#784822');
      px(ctx, ox, oy, u, 3, 8, 10, 5, '#29170b');
    } else {
      px(ctx, ox, oy, u, 2, 4, 12, 10, INK);
      px(ctx, ox, oy, u, 3, 5, 10, 8, '#a16207');
      px(ctx, ox, oy, u, 3, 5, 10, 2, '#ca8a04');
      px(ctx, ox, oy, u, 3, 8, 10, 1, INK);
      px(ctx, ox, oy, u, 6, 7, 4, 3, INK);
      px(ctx, ox, oy, u, 7, 8, 2, 2, '#fde047');
      if (bob === 0) {
        px(ctx, ox, oy, u, 12, 2, 2, 2, '#fef08a');
      }
    }
    return;
  }

  if (spriteKey === 'shrine') {
    px(ctx, ox, oy, u, 2, 10, 12, 5, INK);
    px(ctx, ox, oy, u, 3, 11, 10, 3, '#64748b');
    px(ctx, ox, oy, u, 4, 5, 8, 6, INK);
    px(ctx, ox, oy, u, 5, 6, 6, 4, '#94a3b8');
    const glowY = used ? 2 : 1 - bob;
    px(ctx, ox, oy, u, 5, glowY, 6, 5, INK);
    px(ctx, ox, oy, u, 6, glowY + 1, 4, 3, used ? '#475569' : bob ? '#38bdf8' : '#818cf8');
    if (!used) {
      px(ctx, ox, oy, u, 7, glowY + 2, 2, 1, '#f0f9ff');
    }
    return;
  }

  const SPRITE_ALIASES: Record<string, string> = {
    captain: 'aldric',
    cultist: 'malakor',
    ranger: 'kael',
    scholar: 'selene',
    alchemist: 'orin',
    statue: 'lore_stone',
  };

  const resolvedKey = SPRITE_ALIASES[spriteKey] ?? spriteKey;
  const entry = SPRITE_ATLAS[resolvedKey];
  if (entry) {
    drawMatrix(ctx, ox, oy, size, entry.rows, entry.palette, bob);
    return;
  }

  // Fallback outlined crystal
  px(ctx, ox, oy, u, 4, 4, 8, 8, INK);
  px(ctx, ox, oy, u, 5, 5, 6, 6, '#94a3b8');
}

export function drawPortrait(
  ctx: CanvasRenderingContext2D,
  portraitKey: string,
  size: number,
  vocation?: VocationId
) {
  ctx.imageSmoothingEnabled = false;
  ctx.clearRect(0, 0, size, size);

  // Classic GBC framed backdrop
  ctx.fillStyle = '#1b2333';
  ctx.fillRect(0, 0, size, size);
  ctx.fillStyle = '#253147';
  ctx.fillRect(4, 4, size - 8, size - 8);

  if (portraitKey === 'hero' && vocation) {
    drawHero(ctx, 6, 6, size - 12, vocation, 'down', 0);
  } else {
    drawEntitySprite(ctx, portraitKey, 6, 6, size - 12, 0, false);
  }
}

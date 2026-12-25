import React, { useMemo } from 'react';
import { StyleSheet, View } from 'react-native';
import Svg, { Path } from 'react-native-svg';
import type { Direction, TileType, VocationId } from '../../../src/types/game';
import {
  drawEntitySprite,
  drawHero,
  drawPortrait,
  drawTile,
} from '../../../src/engine/pixelArt';

interface SvgPathBatch {
  fill: string;
  fillOpacity?: number;
  d: string;
}

interface RecordedRect {
  x: number;
  y: number;
  w: number;
  h: number;
  color: string;
}

// Bounded LRU sprite caches so walking & rendering stay 60fps without growing RAM unbounded
const MAX_HERO_CACHE = 24;
const MAX_ENTITY_CACHE = 48;
const MAX_PORTRAIT_CACHE = 12;
const MAX_TILEMAP_CACHE = 2;

const heroPathCache = new Map<string, SvgPathBatch[]>();
const entityPathCache = new Map<string, SvgPathBatch[]>();
const portraitPathCache = new Map<string, SvgPathBatch[]>();
const tileMapCache = new Map<string, [SvgPathBatch[], SvgPathBatch[]]>();

function setBoundedCache<V>(cache: Map<string, V>, key: string, value: V, maxSize: number) {
  if (cache.has(key)) {
    cache.delete(key);
  } else if (cache.size >= maxSize) {
    const oldestKey = cache.keys().next().value;
    if (oldestKey !== undefined) {
      cache.delete(oldestKey);
    }
  }
  cache.set(key, value);
}

/**
 * Releases cached tilemap & sprite buffers not needed for the active zone
 * so Hermes garbage collection frees memory promptly on zone transitions / backgrounding.
 */
export function prunePixelCaches(keepZoneId?: string) {
  if (!keepZoneId) {
    tileMapCache.clear();
    entityPathCache.clear();
    portraitPathCache.clear();
    return;
  }
  for (const key of Array.from(tileMapCache.keys())) {
    if (key !== keepZoneId) {
      tileMapCache.delete(key);
    }
  }
  if (entityPathCache.size > 24) {
    entityPathCache.clear();
  }
  if (portraitPathCache.size > 6) {
    portraitPathCache.clear();
  }
}

function parseColor(color: string): { fill: string; fillOpacity?: number } {
  const m = color.match(
    /^rgba\(\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*,\s*([\d.]+)\s*\)$/i
  );
  if (m) {
    return {
      fill: `rgb(${m[1]},${m[2]},${m[3]})`,
      fillOpacity: parseFloat(m[4]),
    };
  }
  return { fill: color };
}

function createCanvasRecorder() {
  const rects: RecordedRect[] = [];
  const ctx = {
    fillStyle: '#000000',
    imageSmoothingEnabled: false,
    clearRect(_x: number, _y: number, _w: number, _h: number) {
      rects.length = 0;
    },
    fillRect(x: number, y: number, w: number, h: number) {
      if (w <= 0 || h <= 0) return;
      rects.push({ x, y, w, h, color: ctx.fillStyle });
    },
  };
  return {
    ctx: ctx as unknown as CanvasRenderingContext2D,
    rects,
  };
}

/**
 * Merges consecutive same-color rects into minimal SVG <Path> batches
 * while preserving 100% exact painter's order.
 */
function rectsToSequentialPaths(rects: RecordedRect[]): SvgPathBatch[] {
  const batches: SvgPathBatch[] = [];
  let curColor = '';
  let parts: string[] = [];

  const flush = () => {
    if (parts.length === 0) return;
    const { fill, fillOpacity } = parseColor(curColor);
    batches.push({ fill, fillOpacity, d: parts.join('') });
    parts = [];
  };

  for (let i = 0; i < rects.length; i++) {
    const r = rects[i];
    if (r.color !== curColor) {
      flush();
      curColor = r.color;
    }
    parts.push(`M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z`);
  }
  flush();
  return batches;
}

/**
 * Exact z-layered batcher for multi-tile maps:
 * Because tiles occupy disjoint 16x16 regions, assigning an exact per-tile
 * overlap depth allows merging all tiles across the entire 28x20 map into
 * ~60-90 SVG <Path> elements with 100% exact painter's order.
 */
export function bakeTileMapPaths(
  tiles: TileType[][],
  frame: number
): SvgPathBatch[] {
  const height = tiles.length;
  const width = tiles[0]?.length ?? 0;
  const layers = new Map<number, Map<string, string[]>>();
  const tileDepth = new Uint8Array(16 * 16);

  for (let ty = 0; ty < height; ty++) {
    const row = tiles[ty];
    const oy = ty * 16;
    for (let tx = 0; tx < width; tx++) {
      const ox = tx * 16;
      const recorder = createCanvasRecorder();
      drawTile(recorder.ctx, row[tx], tx, ty, 16, frame);
      tileDepth.fill(0);

      for (let i = 0; i < recorder.rects.length; i++) {
        const r = recorder.rects[i];
        const x0 = Math.max(0, Math.min(16, Math.floor(r.x - ox)));
        const y0 = Math.max(0, Math.min(16, Math.floor(r.y - oy)));
        const x1 = Math.max(0, Math.min(16, Math.ceil(r.x + r.w - ox)));
        const y1 = Math.max(0, Math.min(16, Math.ceil(r.y + r.h - oy)));

        let maxD = 0;
        for (let py = y0; py < y1; py++) {
          const base = py * 16;
          for (let px = x0; px < x1; px++) {
            const d = tileDepth[base + px];
            if (d > maxD) maxD = d;
          }
        }
        const z = maxD + 1;
        for (let py = y0; py < y1; py++) {
          const base = py * 16;
          for (let px = x0; px < x1; px++) {
            tileDepth[base + px] = z;
          }
        }

        let colorMap = layers.get(z);
        if (!colorMap) {
          colorMap = new Map<string, string[]>();
          layers.set(z, colorMap);
        }
        let arr = colorMap.get(r.color);
        if (!arr) {
          arr = [];
          colorMap.set(r.color, arr);
        }
        arr.push(`M${r.x} ${r.y}h${r.w}v${r.h}h${-r.w}Z`);
      }
    }
  }

  const sortedDepths = Array.from(layers.keys()).sort((a, b) => a - b);
  const batches: SvgPathBatch[] = [];
  for (const z of sortedDepths) {
    const colorMap = layers.get(z)!;
    colorMap.forEach((parts, color) => {
      const { fill, fillOpacity } = parseColor(color);
      batches.push({ fill, fillOpacity, d: parts.join('') });
    });
  }
  return batches;
}

function getHeroPaths(vocation: VocationId, facing: Direction, walkStep: number): SvgPathBatch[] {
  const key = `${vocation}_${facing}_${walkStep % 4}`;
  const cached = heroPathCache.get(key);
  if (cached) return cached;
  const { ctx, rects } = createCanvasRecorder();
  drawHero(ctx, 0, 0, 16, vocation, facing, walkStep % 4);
  const built = rectsToSequentialPaths(rects);
  setBoundedCache(heroPathCache, key, built, MAX_HERO_CACHE);
  return built;
}

function getEntityPaths(spriteKey: string, bobFrame: number, used: boolean): SvgPathBatch[] {
  const key = `${spriteKey}_${bobFrame}_${used ? 1 : 0}`;
  const cached = entityPathCache.get(key);
  if (cached) return cached;
  const { ctx, rects } = createCanvasRecorder();
  drawEntitySprite(ctx, spriteKey, 0, 0, 16, bobFrame, used);
  const built = rectsToSequentialPaths(rects);
  setBoundedCache(entityPathCache, key, built, MAX_ENTITY_CACHE);
  return built;
}

function getPortraitPaths(portraitKey: string, vocation?: VocationId): SvgPathBatch[] {
  const key = `${portraitKey}_${vocation ?? 'none'}`;
  const cached = portraitPathCache.get(key);
  if (cached) return cached;
  const { ctx, rects } = createCanvasRecorder();
  drawPortrait(ctx, portraitKey, 64, vocation);
  const built = rectsToSequentialPaths(rects);
  setBoundedCache(portraitPathCache, key, built, MAX_PORTRAIT_CACHE);
  return built;
}

interface HeroSpriteProps {
  vocation: VocationId;
  facing?: Direction;
  walkStep?: number;
  size: number;
}

export const HeroPixelSprite: React.FC<HeroSpriteProps> = React.memo(
  ({ vocation, facing = 'down', walkStep = 0, size }) => {
    const paths = useMemo(
      () => getHeroPaths(vocation, facing, walkStep),
      [vocation, facing, walkStep]
    );

    return (
      <Svg width={size} height={size} viewBox="0 0 16 16">
        {paths.map((p, idx) => (
          <Path key={idx} d={p.d} fill={p.fill} fillOpacity={p.fillOpacity} />
        ))}
      </Svg>
    );
  }
);

interface EntitySpriteProps {
  spriteKey: string;
  size: number;
  frame?: number;
  used?: boolean;
}

export const EntityPixelSprite: React.FC<EntitySpriteProps> = React.memo(
  ({ spriteKey, size, frame = 0, used = false }) => {
    const bobFrame = Math.floor(frame / 20) % 2 === 0 ? 0 : 20;
    const paths = useMemo(
      () => getEntityPaths(spriteKey, bobFrame, used),
      [spriteKey, bobFrame, used]
    );

    return (
      <Svg width={size} height={size} viewBox="0 0 16 16">
        {paths.map((p, idx) => (
          <Path key={idx} d={p.d} fill={p.fill} fillOpacity={p.fillOpacity} />
        ))}
      </Svg>
    );
  }
);

interface PortraitSpriteProps {
  portraitKey: string;
  vocation?: VocationId;
  size: number;
}

export const PortraitPixelSprite: React.FC<PortraitSpriteProps> = React.memo(
  ({ portraitKey, vocation, size }) => {
    const paths = useMemo(
      () => getPortraitPaths(portraitKey, vocation),
      [portraitKey, vocation]
    );

    return (
      <Svg width={size} height={size} viewBox="0 0 64 64">
        {paths.map((p, idx) => (
          <Path key={idx} d={p.d} fill={p.fill} fillOpacity={p.fillOpacity} />
        ))}
      </Svg>
    );
  }
);

interface BakedTileLayerProps {
  zoneId: string;
  tiles: TileType[][];
  tileRenderSize: number;
  animParity: number;
}

/**
 * Dual-frame GPU-backed tilemap layer:
 * Pre-bakes both ambient animation frames ONCE per zone and caches them in GPU
 * hardware textures so toggling water/grass animation & panning the camera
 * takes ~0ms on the JS thread with zero SVG re-rasterization.
 */
export const BakedTileLayer: React.FC<BakedTileLayerProps> = React.memo(
  ({ zoneId, tiles, tileRenderSize, animParity }) => {
    const mapW = tiles[0]?.length ?? 28;
    const mapH = tiles.length;
    const pixelW = mapW * tileRenderSize;
    const pixelH = mapH * tileRenderSize;

    const [pathsA, pathsB] = useMemo(() => {
      const cached = tileMapCache.get(zoneId);
      if (cached) return cached;
      const pair: [SvgPathBatch[], SvgPathBatch[]] = [
        bakeTileMapPaths(tiles, 0),
        bakeTileMapPaths(tiles, 26),
      ];
      setBoundedCache(tileMapCache, zoneId, pair, MAX_TILEMAP_CACHE);
      return pair;
    }, [zoneId, tiles]);

    const viewBox = `0 0 ${mapW * 16} ${mapH * 16}`;

    return (
      <View style={{ width: pixelW, height: pixelH }}>
        <View
          renderToHardwareTextureAndroid
          shouldRasterizeIOS
          style={[StyleSheet.absoluteFill, { opacity: animParity === 0 ? 1 : 0 }]}
        >
          <Svg width={pixelW} height={pixelH} viewBox={viewBox}>
            {pathsA.map((p, idx) => (
              <Path key={idx} d={p.d} fill={p.fill} fillOpacity={p.fillOpacity} />
            ))}
          </Svg>
        </View>
        <View
          renderToHardwareTextureAndroid
          shouldRasterizeIOS
          style={[StyleSheet.absoluteFill, { opacity: animParity === 1 ? 1 : 0 }]}
        >
          <Svg width={pixelW} height={pixelH} viewBox={viewBox}>
            {pathsB.map((p, idx) => (
              <Path key={idx} d={p.d} fill={p.fill} fillOpacity={p.fillOpacity} />
            ))}
          </Svg>
        </View>
      </View>
    );
  }
);

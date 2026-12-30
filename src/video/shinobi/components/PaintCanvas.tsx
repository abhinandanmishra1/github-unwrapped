import { useLayoutEffect, useRef, type CSSProperties } from 'react';
import type { Ctx } from '../ink';

/** Painted layers kept across frames and remounts; the oldest go first. */
const paintings = new Map<string, unknown>();
const MAX_PAINTINGS = 12;

/** Layers that are slow to paint, made once per key (which must name everything they depend on). */
function painted<T>(key: string, paint: () => T): T {
  if (!paintings.has(key)) {
    if (paintings.size >= MAX_PAINTINGS) paintings.delete(paintings.keys().next().value as string);
    paintings.set(key, paint());
  }
  return paintings.get(key) as T;
}

type PaintCanvasProps<T> = {
  width: number;
  height: number;
  /** Names the prepared layers; change it whenever `prepare` would paint something else. */
  paintKey: string;
  prepare: () => T;
  /** Draws one frame from the prepared layers. Runs synchronously, before Remotion captures. */
  draw: (ctx: Ctx, layers: T) => void;
  style?: CSSProperties;
};

/** A canvas redrawn from scratch on every render, so each frame depends on nothing but its number. */
export function PaintCanvas<T>({ width, height, paintKey, prepare, draw, style }: PaintCanvasProps<T>) {
  const ref = useRef<HTMLCanvasElement>(null);
  useLayoutEffect(() => {
    const ctx = ref.current?.getContext('2d');
    if (!ctx) return;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';
    ctx.clearRect(0, 0, width, height);
    draw(ctx, painted(`${paintKey}:${width}x${height}`, prepare));
  });
  return <canvas ref={ref} width={width} height={height} style={{ position: 'absolute', left: 0, top: 0, ...style }} />;
}

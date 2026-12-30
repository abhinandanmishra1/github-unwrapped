'use client';

import { useEffect, useRef } from 'react';
import { seeded } from '../video/random';

type Petal = { x: number; y: number; near: number; phase: number; tint: string };

const TINTS = ['#f6d3cd', '#f0b3ae', '#fbe6dc', '#e58f8c'];
/** On a 1440 x 900 window; other sizes get their share. */
const COUNT = 26;

function draw(ctx: CanvasRenderingContext2D, petal: Petal, w: number, h: number, seconds: number) {
  const pace = 14 + petal.near * 46;
  const margin = 30;
  const wrap = (value: number, size: number) => ((((value + margin) % (size + margin * 2)) + size + margin * 2) % (size + margin * 2)) - margin;
  const size = 3 + petal.near * 8;
  ctx.save();
  ctx.translate(wrap(petal.x * w - seconds * pace * 1.3 + Math.sin(seconds + petal.phase) * 14, w), wrap(petal.y * h + seconds * pace, h));
  ctx.rotate(petal.phase + seconds * 0.7);
  ctx.scale(1, 0.3 + 0.7 * Math.abs(Math.cos(petal.phase + seconds * 1.1)));
  ctx.globalAlpha = 0.8 - petal.near * 0.3;
  ctx.fillStyle = petal.tint;
  ctx.beginPath();
  ctx.moveTo(-size, 0);
  ctx.bezierCurveTo(-size * 0.5, -size * 0.85, size * 0.7, -size * 0.7, size, -size * 0.16);
  ctx.lineTo(size * 0.76, 0);
  ctx.lineTo(size, size * 0.16);
  ctx.bezierCurveTo(size * 0.7, size * 0.7, -size * 0.5, size * 0.85, -size, 0);
  ctx.fill();
  ctx.restore();
}

/** Blossom drifting over the page. Still for people who prefer reduced motion. */
export function Petals() {
  const ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const canvas = ref.current;
    const ctx = canvas?.getContext('2d');
    if (!canvas || !ctx) return;
    const random = seeded('petals');
    const still = window.matchMedia('(prefers-reduced-motion: reduce)');
    let petals: Petal[] = [];
    let w = 0;
    let h = 0;
    let frame = 0;
    const started = performance.now();

    const paint = () => {
      ctx.clearRect(0, 0, w, h);
      const seconds = still.matches ? 8 : (performance.now() - started) / 1000 + 8;
      for (const petal of petals) draw(ctx, petal, w, h, seconds);
    };
    const loop = () => {
      paint();
      frame = still.matches || document.hidden ? 0 : requestAnimationFrame(loop);
    };
    const wake = () => {
      cancelAnimationFrame(frame);
      loop();
    };
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = w * ratio;
      canvas.height = h * ratio;
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
      const count = Math.round(Math.min(COUNT * ((w * h) / 1_296_000), COUNT * 1.8));
      while (petals.length < count) petals.push({ x: random(), y: random(), near: random() ** 2.2, phase: random() * 6.3, tint: TINTS[Math.floor(random() * TINTS.length)] });
      petals = petals.slice(0, count);
      paint();
    };

    resize();
    wake();
    window.addEventListener('resize', resize);
    document.addEventListener('visibilitychange', wake);
    still.addEventListener('change', wake);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
      document.removeEventListener('visibilitychange', wake);
      still.removeEventListener('change', wake);
    };
  }, []);
  return <canvas ref={ref} className="drift" aria-hidden="true" />;
}

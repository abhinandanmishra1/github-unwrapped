import { existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { Soundtrack } from './Soundtrack';

describe('Soundtrack', () => {
  it('plays the composed file, which exists in public/', () => {
    const src: string = Soundtrack({ muted: false })?.props.src;
    expect(src).toMatch(/\/audio\/shinobi\.m4a$/);
    expect(existsSync(fileURLToPath(new URL('../../../public/audio/shinobi.m4a', import.meta.url)))).toBe(true);
  });

  it('renders nothing when muted', () => {
    expect(Soundtrack({ muted: true })).toBeNull();
  });
});

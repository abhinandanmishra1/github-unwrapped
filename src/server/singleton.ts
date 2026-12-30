const store = globalThis as typeof globalThis & { __unwrapped?: Map<string, unknown> };

/**
 * One value per process. Next.js can load a module once per route and again on every edit in
 * development, so module variables alone would give each route its own queue and cache.
 */
export function singleton<T>(name: string, create: () => T): T {
  const values = (store.__unwrapped ??= new Map());
  if (!values.has(name)) values.set(name, create());
  return values.get(name) as T;
}

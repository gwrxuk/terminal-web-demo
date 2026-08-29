'use client';

import createCache from '@emotion/cache';
import { CacheProvider, ThemeProvider } from '@emotion/react';
import { useServerInsertedHTML } from 'next/navigation';
import { useState, type ReactNode } from 'react';

import { theme } from '@/lib/theme';

/**
 * Emotion + App Router SSR.
 *
 * Emotion inserts rules as components render. Without this registry the server
 * HTML ships with class names but no stylesheet, so the page flashes unstyled
 * until the client rehydrates. `compat: false` + the `inserted` hook lets us
 * collect exactly the rules produced during the render and emit them in
 * `useServerInsertedHTML`, which streams them into the document head.
 */
export function EmotionRegistry({ children }: { children: ReactNode }) {
  const [registry] = useState(() => {
    const cache = createCache({ key: 'twd' });
    cache.compat = true;
    const inserted: string[] = [];
    const originalInsert = cache.insert.bind(cache);

    cache.insert = (...args: Parameters<typeof originalInsert>) => {
      const serialized = args[1];
      if (cache.inserted[serialized.name] === undefined) {
        inserted.push(serialized.name);
      }
      return originalInsert(...args);
    };

    const flush = (): string[] => inserted.splice(0, inserted.length);
    return { cache, flush };
  });

  useServerInsertedHTML(() => {
    const names = registry.flush();
    if (names.length === 0) return null;

    let styles = '';
    for (const name of names) {
      const rule = registry.cache.inserted[name];
      if (typeof rule === 'string') styles += rule;
    }

    return (
      <style
        data-emotion={`${registry.cache.key} ${names.join(' ')}`}
        dangerouslySetInnerHTML={{ __html: styles }}
      />
    );
  });

  return (
    <CacheProvider value={registry.cache}>
      <ThemeProvider theme={theme}>{children}</ThemeProvider>
    </CacheProvider>
  );
}

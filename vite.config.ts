import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import registry from './src/registry/games.json' with { type: 'json' };

const root = import.meta.dirname;
export const GAMES: string[] = registry.games.map((g) => g.id);

export default defineConfig({
  base: './',
  build: {
    target: 'es2020',
    rollupOptions: {
      input: Object.fromEntries([
        ['main', resolve(root, 'index.html')],
        ...GAMES.map((g) => [g, resolve(root, `${g}.html`)]),
      ]),
    },
  },
});

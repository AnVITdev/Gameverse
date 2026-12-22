import { defineConfig } from 'vite';
import { resolve } from 'node:path';

const root = import.meta.dirname;
export const GAMES = ['chess', 'ludo', 'oanquan', 'horror', 'boom', 'snake', 'sokoban', 'tetris', 'memory'];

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

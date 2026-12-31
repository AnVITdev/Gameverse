import { defineConfig } from 'vite';
import { resolve } from 'node:path';
import { createReadStream, existsSync, statSync } from 'node:fs';
import registry from './src/registry/games.json' with { type: 'json' };

const root = import.meta.dirname;
export const GAMES: string[] = registry.games.filter((g: any) => g.download !== false).map((g: any) => g.id);

export default defineConfig({
  base: './',
  plugins: [{
    name: 'studio-local-preview',
    configureServer(server) {
      // Keep unsigned test builds out of the public directory and production output.
      server.middlewares.use((req, res, next) => {
        const name = 'GameVerse-Windows-x64.zip';
        const file = resolve(root, '../../releases', name);
        if (req.url !== '/studio/' + name || !existsSync(file) ||
            !['127.0.0.1','::1','::ffff:127.0.0.1'].includes(req.socket.remoteAddress ?? '') ||
            !['HEAD','GET'].includes(req.method ?? '')) return next();
        res.setHeader('Content-Type', 'application/zip');
        res.setHeader('Content-Disposition', 'attachment; filename="' + name + '"');
        res.setHeader('Content-Length', statSync(file).size);
        if (req.method === 'HEAD') return res.end();
        createReadStream(file).on('error', next).pipe(res);
      });
    },
  }],
  build: {
    target: 'es2020',
    rollupOptions: {
      input: Object.fromEntries([
        ['main', resolve(root, 'index.html')],
        ['characters', resolve(root, 'characters.html')],
        ['npcs', resolve(root, 'npcs.html')],
        ...GAMES.map((g) => [g, resolve(root, `${g}.html`)]),
        ['suika-merge', resolve(root, 'suika-merge.html')],
        ['survivors', resolve(root, 'survivors.html')],
        ['idle-tycoon', resolve(root, 'idle-tycoon.html')],
      ]),
      output: {
        manualChunks(id) {
          if (id.includes('node_modules')) return 'vendor';
          if (id.includes('/src/engine/')) return 'engine';
          if (id.includes('/src/hub/')) return 'hub';
        },
      },
    },
  },
});

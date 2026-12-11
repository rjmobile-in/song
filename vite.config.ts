import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import fs from 'node:fs';
import path from 'node:path';

const AUDIO_EXT = /\.(mp3|wav|ogg|m4a|aac|flac)$/i;

function getBundledSongs(rootDir: string): string[] {
  const songsDir = path.join(rootDir, 'songs');
  if (!fs.existsSync(songsDir)) return [];
  return fs
    .readdirSync(songsDir, { withFileTypes: true })
    .filter((d) => d.isFile() && AUDIO_EXT.test(d.name))
    .map((d) => d.name)
    .sort((a, b) => a.localeCompare(b, undefined, { numeric: true, sensitivity: 'base' }));
}

function rjSongsStaticPlugin(): Plugin {
  let rootDir = process.cwd();
  let outDir = 'dist';

  return {
    name: 'rj-songs-static-assets',
    configResolved(config) {
      rootDir = config.root;
      outDir = config.build.outDir;
    },
    configureServer(server) {
      server.middlewares.use((req, res, next) => {
        const urlPath = (req.url || '').split('?')[0];
        if (urlPath === '/logo.png') {
          const logoPath = path.join(rootDir, 'logo.png');
          if (fs.existsSync(logoPath)) {
            res.setHeader('Content-Type', 'image/png');
            fs.createReadStream(logoPath).pipe(res);
            return;
          }
        }
        if (urlPath.startsWith('/songs/')) {
          const filename = decodeURIComponent(urlPath.slice('/songs/'.length));
          if (!filename.includes('..') && !filename.includes('/')) {
            const filePath = path.join(rootDir, 'songs', filename);
            if (fs.existsSync(filePath) && fs.statSync(filePath).isFile()) {
              const stat = fs.statSync(filePath);
              const range = req.headers.range;
              res.setHeader('Accept-Ranges', 'bytes');
              res.setHeader('Content-Type', 'audio/mpeg');
              if (range) {
                const [startStr, endStr] = range.replace(/bytes=/, '').split('-');
                const start = parseInt(startStr, 10) || 0;
                const end = endStr ? parseInt(endStr, 10) : stat.size - 1;
                res.statusCode = 206;
                res.setHeader('Content-Range', `bytes ${start}-${end}/${stat.size}`);
                res.setHeader('Content-Length', end - start + 1);
                fs.createReadStream(filePath, { start, end }).pipe(res);
              } else {
                res.setHeader('Content-Length', stat.size);
                fs.createReadStream(filePath).pipe(res);
              }
              return;
            }
          }
        }
        next();
      });
    },
    closeBundle() {
      const targetDir = path.resolve(rootDir, outDir);
      const logoSrc = path.join(rootDir, 'logo.png');
      if (fs.existsSync(logoSrc)) {
        fs.copyFileSync(logoSrc, path.join(targetDir, 'logo.png'));
      }
      const songsSrc = path.join(rootDir, 'songs');
      const songsDest = path.join(targetDir, 'songs');
      if (fs.existsSync(songsSrc)) {
        fs.mkdirSync(songsDest, { recursive: true });
        for (const entry of fs.readdirSync(songsSrc, { withFileTypes: true })) {
          if (entry.isFile() && AUDIO_EXT.test(entry.name)) {
            fs.copyFileSync(path.join(songsSrc, entry.name), path.join(songsDest, entry.name));
          }
        }
      }
    },
  };
}

export default defineConfig({
  base: './',
  plugins: [react(), rjSongsStaticPlugin()],
  define: {
    __BUNDLED_SONGS__: JSON.stringify(getBundledSongs(__dirname)),
  },
});

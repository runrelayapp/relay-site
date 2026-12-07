import { defineConfig, type Plugin, type PreviewServer, type ViteDevServer } from 'vite';
import react from '@vitejs/plugin-react';
import { copyFileSync, createReadStream, existsSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import path from 'node:path';
import { fileURLToPath, URL } from 'node:url';

function sendHomeHtml(res: ServerResponse, filePath: string): void {
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  createReadStream(filePath).pipe(res);
}

function serveMarketingHome(): Plugin {
  const homeDev = fileURLToPath(new URL('./public/home.html', import.meta.url));
  const distDir = fileURLToPath(new URL('./dist', import.meta.url));

  const intercept = (server: PreviewServer | ViteDevServer, filePath: string): void => {
    server.middlewares.use((req: IncomingMessage, res: ServerResponse, next: () => void) => {
      const url = req.url?.split('?')[0];
      const method = req.method ?? 'GET';

      if ((method === 'GET' || method === 'HEAD') && url === '/' && existsSync(filePath)) {
        sendHomeHtml(res, filePath);
        return;
      }

      next();
    });
  };

  return {
    name: 'serve-marketing-home',
    configureServer(server) {
      intercept(server, homeDev);
    },
    configurePreviewServer(server) {
      intercept(server, path.join(distDir, 'index.html'));
    },
    closeBundle() {
      const spaIndex = path.join(distDir, 'index.html');
      const appHtml = path.join(distDir, 'app.html');
      const homeHtml = path.join(distDir, 'home.html');

      if (!existsSync(spaIndex) || !existsSync(homeHtml)) {
        return;
      }

      copyFileSync(spaIndex, appHtml);
      copyFileSync(homeHtml, spaIndex);
    }
  };
}

export default defineConfig({
  plugins: [serveMarketingHome(), react()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  }
});

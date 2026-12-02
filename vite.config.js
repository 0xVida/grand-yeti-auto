import { defineConfig, loadEnv } from 'vite';
import fs from 'node:fs';
import path from 'node:path';
import { handleRelayRequest } from './api/gas-relay.js';

// Copies classic runtime script/style/asset folders into dist/ on production build
function frostStaticRuntimePlugin() {
  const dirsToCopy = ['js', 'css', 'vendor', 'assets'];
  return {
    name: 'frost-static-runtime',
    closeBundle() {
      const rootDir = process.cwd();
      const outDir = path.resolve(rootDir, 'dist');
      for (const dir of dirsToCopy) {
        const src = path.join(rootDir, dir);
        const dest = path.join(outDir, dir);
        if (fs.existsSync(src)) {
          fs.cpSync(src, dest, { recursive: true });
        }
      }
    }
  };
}

// Link previews need full addresses. The site address comes from SITE_URL, or from Vercel / Netlify when they build it.
function linkPreviewPlugin() {
  const env = process.env;
  const host = env.SITE_URL || env.VERCEL_PROJECT_PRODUCTION_URL || env.URL || '';
  const site = host ? (/^https?:/.test(host) ? host : 'https://' + host).replace(/\/+$/, '') + '/' : '';
  return {
    name: 'link-preview',
    transformIndexHtml: { order: 'post', handler: (html) => html.replaceAll('%SITE%', site) }
  };
}

function frostGasRelayPlugin(env) {
  return {
    name: 'frost-gas-relay',
    configureServer(server) {
      server.middlewares.use('/api/gas-relay', (req, res) => {
        const chunks = [];
        let total = 0;
        let overflow = false;
        req.on('data', (chunk) => {
          total += chunk.length;
          if (total > 32 * 1024 + 1) {
            overflow = true;
            return;
          }
          chunks.push(chunk);
        });
        req.on('end', async () => {
          if (overflow) {
            res.statusCode = 413;
            res.setHeader('Content-Type', 'application/json');
            res.setHeader('Cache-Control', 'no-store');
            res.end(JSON.stringify({ error: 'Request body too large' }));
            return;
          }
          const rawBody = Buffer.concat(chunks).toString('utf8');
          const ip = (req.socket && req.socket.remoteAddress) || '127.0.0.1';
          const result = await handleRelayRequest(req.method, rawBody, ip, env);
          res.statusCode = result.status;
          res.setHeader('Content-Type', 'application/json');
          res.setHeader('Cache-Control', 'no-store');
          res.end(JSON.stringify(result.body));
        });
      });
    }
  };
}

export default defineConfig(({ mode }) => {
  const env = { ...loadEnv(mode, process.cwd(), ''), ...process.env };
  return {
    publicDir: false,
    server: {
      port: 5173,
      strictPort: true
    },
    preview: {
      port: 5173,
      strictPort: true
    },
    build: {
      outDir: 'dist',
      emptyOutDir: true
    },
    // The wallet is fetched in the middle of a game. Without this list Vite would find its parts only then, and reload the page.
    optimizeDeps: {
      include: ['@mysten/sui/grpc', '@mysten/sui/transactions', '@mysten/sui/utils', '@mysten/sui/keypairs/passkey', '@mysten/enoki', '@mysten/wallet-standard', 'qrcode']
    },
    plugins: [linkPreviewPlugin(), frostGasRelayPlugin(env), frostStaticRuntimePlugin()]
  };
});

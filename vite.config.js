import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import http from 'http'
import https from 'https'

// Custom Middleware to mimic Vercel's api/proxy.js
const customProxyMiddleware = () => ({
  name: 'custom-proxy',
  configureServer(server) {
    server.middlewares.use('/api/proxy', async (req, res, next) => {
      const targetUrl = req.headers['x-target-url'];

      console.log(`[CustomProxy] Request for: ${targetUrl}`);

      if (!targetUrl) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Missing x-target-url header' }));
        return;
      }

      const method = req.method;
      const headers = { ...req.headers };
      delete headers.host; // Remove host header to avoid issues

      // Determine correct agent/protocol
      const isHttps = targetUrl.startsWith('https');
      const requestLib = isHttps ? https : http;

      // Parse URL
      let urlObj;
      try {
        urlObj = new URL(targetUrl);
      } catch (e) {
        res.statusCode = 400;
        res.end(JSON.stringify({ error: 'Invalid URL' }));
        return;
      }

      const options = {
        hostname: urlObj.hostname,
        port: urlObj.port || (isHttps ? 443 : 80),
        path: urlObj.pathname + urlObj.search,
        method: method,
        headers: headers,
        rejectUnauthorized: false // Allow self-signed certs locally
      };

      const proxyReq = requestLib.request(options, (proxyRes) => {
        res.writeHead(proxyRes.statusCode, proxyRes.headers);
        proxyRes.pipe(res);
      });

      proxyReq.on('error', (e) => {
        console.error('[CustomProxy] Error:', e);
        res.statusCode = 500;
        res.end(JSON.stringify({ error: 'Proxy Request Failed', details: e.message }));
      });

      // Stream data from client to target
      req.pipe(proxyReq);
    });
  }
})

// Emit real HTML entries so static hosts can serve direct route requests.
const staticRouteEntries = () => ({
  name: 'static-route-entries',
  enforce: 'post',
  generateBundle(_options, bundle) {
    const index = bundle['index.html'];
    if (!index || index.type !== 'asset') return;
    for (const route of ['launch', 'admin', 'inspector', 'diagnostic-verifier', 'fhir-fetcher']) {
      this.emitFile({ type: 'asset', fileName: route + '/index.html', source: index.source });
    }
  }
})

// Default to the root for local use and Vercel; Pages builds set their project path.
// https://vitejs.dev/config/
export default defineConfig({
  base: process.env.IMAGECODER_BASE_PATH || '/',
  plugins: [react(), customProxyMiddleware(), staticRouteEntries()]
})
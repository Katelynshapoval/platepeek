import { createHash } from 'node:crypto';
import { existsSync, readdirSync, readFileSync } from 'node:fs';
import { Readable } from 'node:stream';
import type { Plugin } from 'vite';

type Handler = (request: Request) => Promise<Response>;

// Runs the files in "api" during development, the way Vercel runs them online.
export function localApi(): Plugin {
  return {
    name: 'local-api',
    apply: 'serve',
    configureServer(server) {
      if (existsSync('.env.local')) process.loadEnvFile('.env.local');
      server.middlewares.use('/api', async (req, res) => {
        try {
          const name = /^\/([a-z-]+)$/.exec(req.url ?? '')?.[1];
          const file = `api/${name}.ts`;
          const method = req.method ?? 'GET';
          const routes = name && existsSync(file) ? await server.ssrLoadModule(`/${file}`) : {};
          const handler = routes[method] as Handler | undefined;
          if (!handler) {
            res.writeHead(404).end();
            return;
          }
          const hasBody = method !== 'GET' && method !== 'HEAD';
          const request = new Request(`http://localhost/api/${name}`, {
            method,
            headers: req.headers as Record<string, string>,
            body: hasBody ? (Readable.toWeb(req) as ReadableStream) : undefined,
            duplex: 'half',
          } as RequestInit);
          const response = await handler(request);
          res.writeHead(response.status, Object.fromEntries(response.headers));
          if (response.body) Readable.fromWeb(response.body as never).pipe(res);
          else res.end();
        } catch (error) {
          console.error(error);
          if (!res.headersSent) res.writeHead(500);
          res.end();
        }
      });
    },
  };
}

// Writes the file that keeps the app working without internet, with a list of everything it needs.
export function offlineApp(): Plugin {
  return {
    name: 'offline-app',
    apply: 'build',
    generateBundle(_options, bundle) {
      const files = [...Object.keys(bundle), ...readdirSync('public')].filter(
        (file) => !/\.(map|woff)$/.test(file) && file !== 'index.html' && file !== 'robots.txt',
      );
      const list = ['/', ...files.map((file) => `/${file}`)];
      const page = readFileSync('index.html', 'utf8');
      // Icons keep their names, so their contents count too. Otherwise phones would keep old ones.
      const hash = createHash('sha256').update(list.join() + page);
      for (const file of readdirSync('public')) hash.update(readFileSync(`public/${file}`));
      const version = hash.digest('hex').slice(0, 12);
      const source = readFileSync('src/service-worker.js', 'utf8')
        .replace('__VERSION__', version)
        .replace("'__FILES__'", list.map((file) => JSON.stringify(file)).join(', '));
      this.emitFile({ type: 'asset', fileName: 'sw.js', source });
    },
  };
}

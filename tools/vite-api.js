import {loadEnv} from 'vite';

const SERVER_KEYS = ['VITE_SUPABASE_URL', 'SUPABASE_SECRET_KEY', 'MOLLIE_API_KEY', 'PRODIGI_API_KEY', 'RESEND_API_KEY', 'MAIL_FROM'];

/** Laat `npm run dev` de functies in /api draaien, zoals Vercel dat online doet. */
export function apiPlugin() {
    return {
        name: 'gedichtgevel-api',
        apply: 'serve',
        configureServer(server) {
            const env = loadEnv(server.config.mode, server.config.root, '');
            SERVER_KEYS.forEach((key) => {
                if (env[key]) process.env[key] ??= env[key];
            });
            server.middlewares.use('/api', async (request, response, next) => {
                const url = new URL(request.originalUrl, `http://${request.headers.host}`);
                const name = url.pathname.match(/^\/api\/([a-z-]+)$/)?.[1];
                if (!name) return next();
                try {
                    const chunks = [];
                    for await (const chunk of request) chunks.push(chunk);
                    const module = await server.ssrLoadModule(`/api/${name}.js`);
                    const handler = module[request.method];
                    const result = handler
                        ? await handler(new Request(url, {
                            method: request.method,
                            headers: Object.entries(request.headers).filter(([, value]) => typeof value === 'string'),
                            body: chunks.length ? Buffer.concat(chunks) : undefined,
                        }))
                        : new Response(null, {status: 405});
                    response.writeHead(result.status, Object.fromEntries(result.headers));
                    response.end(Buffer.from(await result.arrayBuffer()));
                } catch (error) {
                    next(error);
                }
            });
        },
    };
}

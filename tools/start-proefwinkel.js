/** `npm run proefwinkel`: de site met nagemaakte database en betalingen. */
import {createServer} from 'vite';
import {createBackend} from './proefwinkel.js';

const PORT = Number(process.env.PORT) || 5173;
const backend = await createBackend();
Object.assign(process.env, await backend.start(5430), {VITE_SUPABASE_ANON_KEY: 'sb_publishable_proefwinkel'});

const server = await createServer({server: {port: PORT, strictPort: true}});
await server.listen();
server.printUrls();
console.log('\n  Proefwinkel: niets wordt bewaard en er gaat geen echt geld om. Er wordt niets gedrukt.');

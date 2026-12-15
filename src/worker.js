// Cloudflare Worker entry: /api/sync goes to the sync function, everything else is served from public/.
import { onRequest as sync } from '../functions/api/sync.js';
export default {
  async fetch(request, env) {
    const { pathname } = new URL(request.url);
    if (pathname === '/api/sync') return sync({ request, env });
    return env.ASSETS.fetch(request);
  }
};

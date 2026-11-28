import type { Core } from '@strapi/strapi';

const config = ({ env }: Core.Config.Shared.ConfigParams): Core.Config.Server => ({
  host: env('HOST', '127.0.0.1'),
  port: env.int('PORT', 1340),
  /**
   * Behind nginx (and optionally Cloudflare). Without this ctx.ip is the proxy's
   * own address (127.0.0.1), so the per-IP rate limits on enquiries, questions
   * and answers (src/middlewares/rate-limit.ts) are one bucket shared by every
   * visitor. With it Koa reads X-Forwarded-For; only its last two entries are
   * trusted (the visitor as Cloudflare saw them, and the edge nginx appended),
   * because Cloudflare appends to whatever the visitor sent rather than
   * replacing it. The website's server-side calls send a single entry.
   */
  // TRUST_PROXY_IPS: how many trailing X-Forwarded-For entries to trust.
  // 1 (default) = nginx is the edge: only what nginx appended is used, so a
  // forged entry is ignored. 2 = Cloudflare in front of nginx.
  proxy: {
    koa: env.bool('TRUST_PROXY', true),
    maxIpsCount: env.int('TRUST_PROXY_IPS', env('CLOUDFLARE_ONLY') === 'true' ? 2 : 1),
  },
  app: {
    keys: env.array('APP_KEYS')!,
  },
  webhooks: {
    populateRelations: env.bool('WEBHOOKS_POPULATE_RELATIONS', false),
  },
});

export default config;

import type { Core } from '@strapi/strapi';
import type Koa from 'koa';

import { isAllowedOrigin } from '../utils/cloudflare';

/**
 * Refuses requests that reached nginx from anywhere but a Cloudflare edge, so
 * the admin panel and API cannot be reached by calling the server's IP
 * directly. nginx overwrites X-Real-IP with the connecting address, so it
 * cannot be forged by the client. See src/utils/cloudflare.ts.
 *
 * Enforced only with CLOUDFLARE_ONLY=true: unset it before switching
 * Cloudflare's proxy off, or the CMS answers 403 to everyone.
 */
const LOOPBACK = new Set(['127.0.0.1', '::1', '::ffff:127.0.0.1']);

const cloudflareOnly: Core.MiddlewareFactory = () => {
  const enforced = process.env.CLOUDFLARE_ONLY === 'true';

  return async (ctx: Koa.Context, next: Koa.Next) => {
    if (enforced) {
      const remoteAddress = ctx.socket?.remoteAddress?.trim() ?? '';
      if (!LOOPBACK.has(remoteAddress)) {
        ctx.status = 403;
        ctx.body = 'Forbidden';
        return;
      }
      const realIp = ctx.request.headers['x-real-ip'];
      if (!isAllowedOrigin(Array.isArray(realIp) ? realIp[0] : realIp)) {
        ctx.status = 403;
        ctx.body = 'Forbidden';
        return;
      }
    }
    await next();
  };
};

export default cloudflareOnly;

import type { Core } from '@strapi/strapi';

import { grantPublicReadAccess } from './bootstrap/public-permissions';
import { configurePasswordRecovery } from './bootstrap/password-recovery';

export default {
  register({ strapi }: { strapi: Core.Strapi }) {
    strapi.customFields.register({
      name: 'html-css-preview',
      type: 'json',
      inputSize: { default: 12, isResizable: false },
    });

    strapi.server.use(async (ctx, next) => {
      if (ctx.path.toLowerCase().replace(/\/+$/, '') === '/api/fuzzy-search/search') {
        if (ctx.query && typeof ctx.query === 'object') {
          delete (ctx.query as Record<string, unknown>).status;
          delete (ctx.query as Record<string, unknown>).populate;
        }
      }
      await next();
    });
  },

  /**
   * Runs on every boot. Permission granting is idempotent — it only adds actions
   * that are missing — so restarts are safe and a fresh database comes up
   * correctly configured without anyone clicking through the admin panel.
   */
  async bootstrap({ strapi }: { strapi: Core.Strapi }) {
    await grantPublicReadAccess(strapi);
    await configurePasswordRecovery(strapi);
  },
};


import type { Core } from '@strapi/strapi';

/** Public and authenticated-user REST reads must not turn editorial drafts into readable content. */
export const anonymousPublished: Core.MiddlewareHandler = async (ctx, next) => {
  const strategy = (ctx.state.auth as { strategy?: { name?: string } } | undefined)?.strategy?.name;
  if (strategy !== 'api-token') {
    ctx.query = { ...ctx.query, status: 'published' };
  }
  await next();
};

export const publishedReadConfig = {
  find: { middlewares: [anonymousPublished] },
  findOne: { middlewares: [anonymousPublished] },
};
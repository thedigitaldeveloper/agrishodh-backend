import { factories } from '@strapi/strapi';

const coreRouter = factories.createCoreRouter('api::student-profile.student-profile');

const customRoutes = [
  {
    method: 'GET' as const,
    path: '/student-profiles/me',
    handler: 'student-profile.me',
    config: { policies: [], middlewares: [] },
  },
  {
    method: 'PUT' as const,
    path: '/student-profiles/me',
    handler: 'student-profile.updateMe',
    config: { policies: [], middlewares: [] },
  },
];

export default {
  type: coreRouter.type,
  prefix: coreRouter.prefix,
  get routes() {
    const core = Array.isArray(coreRouter.routes) ? coreRouter.routes : coreRouter.routes();
    return [...customRoutes, ...core];
  },
};

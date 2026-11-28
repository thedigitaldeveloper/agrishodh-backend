import { factories } from '@strapi/strapi';

import { PRESETS, withPopulate } from '../../../utils/populate';

// Response shape is fixed server-side; see src/utils/populate.ts.
const coreRouter = factories.createCoreRouter('api::university-content.university-content', {
  config: {
    find: { middlewares: [withPopulate(PRESETS['university-content'].detail)] },
    findOne: { middlewares: [withPopulate(PRESETS['university-content'].detail)] },
  },
});

const customRoutes = [
  {
    method: 'GET' as const,
    // Sits above the generated /:documentId route, so "index" is never
    // mistaken for a document id.
    path: '/university-contents/index',
    handler: 'university-content.index',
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

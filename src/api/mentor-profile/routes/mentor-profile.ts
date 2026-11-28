import { factories } from '@strapi/strapi';

import { findBySlugRoute } from '../../../utils/find-by-slug';
import { PRESETS, withPopulate } from '../../../utils/populate';

// Reading is public; writing goes through the /me routes and is refused here.
const coreRouter = factories.createCoreRouter('api::mentor-profile.mentor-profile', {
  config: {
    find: { middlewares: [withPopulate(PRESETS['mentor-profile'].card)] },
    findOne: { middlewares: [withPopulate(PRESETS['mentor-profile'].detail)] },
  },
});

/**
 * Custom routes are declared before the generated `/:documentId` route so
 * "me" and "slug" are never parsed as document ids regardless of filesystem order.
 */
const customRoutes = [
  {
    method: 'GET' as const,
    path: '/mentor-profiles/me',
    handler: 'mentor-profile.me',
    config: { policies: [], middlewares: [] },
  },
  {
    method: 'PUT' as const,
    path: '/mentor-profiles/me',
    handler: 'mentor-profile.updateMe',
    config: { policies: [], middlewares: [] },
  },
  {
    method: 'GET' as const,
    path: '/mentor-profiles/slug/:slug/busy',
    handler: 'mentor-profile.busy',
    config: { policies: [], middlewares: [] },
  },
  findBySlugRoute('mentor-profiles', 'mentor-profile'),
];

export default {
  type: coreRouter.type,
  prefix: coreRouter.prefix,
  get routes() {
    const core = Array.isArray(coreRouter.routes) ? coreRouter.routes : coreRouter.routes();
    return [...customRoutes, ...core];
  },
};

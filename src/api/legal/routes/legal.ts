import { factories } from '@strapi/strapi';

import { PRESETS, withPopulate } from '../../../utils/populate';

// Response shape is fixed server-side; see src/utils/populate.ts.
export default factories.createCoreRouter('api::legal.legal', {
  config: {
    find: { middlewares: [withPopulate(PRESETS['legal'].card)] },
    findOne: { middlewares: [withPopulate(PRESETS['legal'].detail)] },
  },
});

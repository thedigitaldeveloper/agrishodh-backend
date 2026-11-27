import { factories } from '@strapi/strapi';

import { PRESETS, withPopulate } from '../../../utils/populate';

// Response shape is fixed server-side; see src/utils/populate.ts.
export default factories.createCoreRouter('api::site-setting.site-setting', {
  config: {
    find: { middlewares: [withPopulate(PRESETS['site-setting'].detail)] },
  },
});

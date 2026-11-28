import { factories } from '@strapi/strapi';

import { PRESETS, withPopulate } from '../../../utils/populate';

export default factories.createCoreRouter('api::home.home', {
  config: {
    find: { middlewares: [withPopulate(PRESETS.home.detail)] },
  },
});

import { factories } from '@strapi/strapi';

import { PRESETS, withPopulate } from '../../../utils/populate';

export default factories.createCoreRouter('api::master.master', {
  config: {
    find: { middlewares: [withPopulate(PRESETS.master.detail)] },
    findOne: { middlewares: [withPopulate(PRESETS.master.detail)] },
  },
});

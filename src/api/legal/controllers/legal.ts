import { factories } from '@strapi/strapi';

import { findBySlugAction } from '../../../utils/find-by-slug';
import { PRESETS } from '../../../utils/populate';

export default factories.createCoreController('api::legal.legal', () => ({
  findBySlug: findBySlugAction('api::legal.legal', PRESETS['legal'].detail),
}));

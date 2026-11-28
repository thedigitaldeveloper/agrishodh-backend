import { anonymousPublished } from './published-read';
/**
 * Populate presets.
 *
 * The previous site let the frontend decide what to populate, which produced
 * 2 kB query strings and, worse, `populate=deep` — a recursive traversal that
 * took roughly four seconds on a university page. The fix is structural: the
 * shape of every response is decided here, on the server, and the middleware
 * below *overwrites* whatever populate a caller sent. A client can filter, sort
 * and paginate; it cannot ask the database to walk the whole graph.
 *
 * Presets come in two sizes per entity — `card` for listings, `detail` for a
 * single entry — because a listing of 24 universities does not need brochures,
 * SEO components or section indexes.
 */
import type { Core } from '@strapi/strapi';

type Populate = Record<string, unknown>;

/** Only the media fields next/image actually consumes. */
const IMAGE = {
  fields: ['url', 'alternativeText', 'width', 'height', 'formats', 'updatedAt', 'hash'],
} as const;

const FILE = { fields: ['url', 'name', 'ext', 'size'] } as const;

/** Lookup tables — always just a label and a slug. */
const TAXONOMY = { fields: ['name', 'slug'] } as const;

const SEO = {
  populate: {
    metaImage: IMAGE,
    metaSocial: { populate: { image: IMAGE } },
  },
} as const;

// --- dynamic zone ----------------------------------------------------------

/**
 * Components omitted from `on` are dropped from the response entirely, so every
 * component allowed in the zone has to be listed here.
 */
const CONTENT_ZONE = {
  on: {
    'common.html-section': { populate: '*' },
    'common.custom-section': { populate: { image: IMAGE } },
    'common.rich-text': { populate: '*' },
    'common.title-description': { populate: '*' },
    'college.fee-structure': { populate: '*' },
    'common.notification': { populate: '*' },
    'common.bullet-list': { populate: { items: { populate: '*' } } },
    'common.highlight-list': { populate: { items: { populate: '*' } } },
    'college.steps-section': { populate: { steps: { populate: '*' } } },
    'college.faq-section': { populate: { faqs: { populate: '*' } } },
    'college.images': {
      populate: {
        images: { populate: { desktop_image: IMAGE, mobile_image: IMAGE } },
      },
    },
    'college.featured': {
      populate: {
        cards: { populate: { image: IMAGE, mob_image: IMAGE } },
      },
    },
    'college.campus-tour': {
      populate: {
        video: { populate: { desktop_image: IMAGE, mobile_image: IMAGE } },
        googlemap: { populate: '*' },
      },
    },
  },
} as const;

// --- university ------------------------------------------------------------

const UNIVERSITY_CARD = {
  logo: IMAGE,
  card_logo: IMAGE,
  fav_icon: IMAGE,
  image: IMAGE,
  programs: { fields: ['name', 'slug', 'short_name'] },
  ownership_type: TAXONOMY,
  course_modes: TAXONOMY,
  approvals: TAXONOMY,
  affiliations: TAXONOMY,
  rankings: TAXONOMY,
  streams: TAXONOMY,
  tag: TAXONOMY,
} satisfies Populate;

const SECTION_REFS = {
  fields: ['name', 'slug', 'secondary_slug', 'display_name', 'heading', 'position', 'section_key'],
  sort: ['position:asc', 'id:asc'],
} as const;

const UNIVERSITY_DETAIL = {
  ...UNIVERSITY_CARD,
  approvals: { fields: ['name', 'slug'], populate: { logo: IMAGE } },
  image: IMAGE,
  banners: {
    fields: ['heading', 'media_type'],
    populate: { desktop_image: IMAGE, mobile_image: IMAGE },
  },
  brochure: FILE,
  seo: SEO,
  highlights: { populate: '*' },
  exams: TAXONOMY,
  courses: TAXONOMY,
  course_modes: TAXONOMY,
  course_types: TAXONOMY,
  institute_tiers: TAXONOMY,
  faculties: { populate: { photo: IMAGE }, sort: ['position:asc'] },
  recruiters: { populate: { logo: IMAGE } },
  program_fees: { populate: { program: { fields: ['name', 'slug'] } } },
  editorial_posts: {
    fields: ['name', 'slug', 'description', 'type', 'publishedAt'],
    sort: ['publishedAt:desc'],
  },
  university_contents: SECTION_REFS,
} satisfies Populate;

/** A bounded catalogue projection for the curated homepage; no detail bodies. */
const UNIVERSITY_HOMEPAGE = {
  ...UNIVERSITY_CARD,
  image: IMAGE,
  highlights: { populate: '*' },
  programs: { fields: ['name', 'slug', 'short_name'] },
  courses: { fields: ['name', 'slug'] },
  program_fees: {
    fields: ['fee', 'note'],
    populate: { program: { fields: ['slug'] } },
  },
} satisfies Populate;

// --- program ---------------------------------------------------------------

const COURSE = { fields: ['name', 'slug'], populate: { level: TAXONOMY, icon: IMAGE } } as const;

const PROGRAM_CARD = {
  universities: {
    fields: ['name', 'slug', 'short_mark'],
    populate: { logo: IMAGE, card_logo: IMAGE },
  },
  program_icon: IMAGE,
  thumbnail: IMAGE,
  hero_image: IMAGE,
  syllabus: FILE,
  course: COURSE,
  stream: TAXONOMY,
  course_mode: TAXONOMY,
  course_type: TAXONOMY,
  duration_type: TAXONOMY,
  eligibilities: TAXONOMY,
  exams: TAXONOMY,
  tag: TAXONOMY,
  highlights: { populate: '*' },
} satisfies Populate;

const PROGRAM_DETAIL = {
  ...PROGRAM_CARD,
  brochure: FILE,
  seo: SEO,
  universities: {
    populate: {
      ...UNIVERSITY_CARD,
      program_fees: { populate: { program: { fields: ['name', 'slug'] } } },
    },
  },
  university_contents: SECTION_REFS,
} satisfies Populate;

const PROGRAM_HOMEPAGE = {
  ...PROGRAM_CARD,
  brochure: FILE,
  syllabus: FILE,
} satisfies Populate;

// --- course -----------------------------------------------------------

const COURSE_CARD = {
  icon: IMAGE,
  stream: TAXONOMY,
  level: TAXONOMY,
} satisfies Populate;

const COURSE_DETAIL = {
  ...COURSE_CARD,
  seo: SEO,
  programs: { populate: PROGRAM_CARD, sort: ['position:asc'] },
} satisfies Populate;

// --- other entities --------------------------------------------------------

const EXAMINATION_CARD = {
  logo: IMAGE,
  streams: TAXONOMY,
  courses: TAXONOMY,
  tags: TAXONOMY,
} satisfies Populate;

const EXAMINATION_DETAIL = {
  ...EXAMINATION_CARD,
  seo: SEO,
  notification: { populate: '*' },
  important_links: { populate: '*' },
  universities: { populate: UNIVERSITY_CARD },
  university_contents: SECTION_REFS,
} satisfies Populate;

const SCHEME_CARD = { image: IMAGE, logo: IMAGE } satisfies Populate;

const SCHEME_DETAIL = {
  ...SCHEME_CARD,
  seo: SEO,
  university_contents: SECTION_REFS,
} satisfies Populate;

const BLOG_CARD = {
  image: IMAGE,
  thumbnail: IMAGE,
  tags: TAXONOMY,
} satisfies Populate;

const BLOG_DETAIL = {
  ...BLOG_CARD,
  seo: SEO,
  download: FILE,
  body_html: { populate: '*' },
  courses: TAXONOMY,
  exams: TAXONOMY,
  streams: TAXONOMY,
  universities: { fields: ['name', 'slug'] },
  programs: { fields: ['name', 'slug'] },
} satisfies Populate;

// --- Q&A -------------------------------------------------------------------

const QUESTION_CARD = {
  streams: TAXONOMY,
  courses: TAXONOMY,
} satisfies Populate;

const QUESTION_DETAIL = {
  ...QUESTION_CARD,
  seo: SEO,
  universities: { fields: ['name', 'slug'] },
  answers: {
    fields: ['body', 'author_name', 'is_expert', 'is_accepted', 'createdAt'],
    sort: ['is_accepted:desc', 'createdAt:asc'],
  },
} satisfies Populate;

/** A single content section, with its body. This is the one deep read. */
const CONTENT_DETAIL = {
  seo: SEO,
  content: CONTENT_ZONE,
  university: { fields: ['name', 'slug'] },
  program: { fields: ['name', 'slug'] },
  examination: { fields: ['name', 'slug'] },
  scheme: { fields: ['name', 'slug'] },
} satisfies Populate;

// --- testimonials ----------------------------------------------------------

const TESTIMONIAL_CARD = {
  photo: IMAGE,
  university: { fields: ['name', 'slug'] },
} satisfies Populate;

// --- mentors ---------------------------------------------------------------

const MENTOR_CARD = {
  photo: IMAGE,
  streams: TAXONOMY,
  courses: TAXONOMY,
} satisfies Populate;

const MENTOR_DETAIL = {
  ...MENTOR_CARD,
  seo: SEO,
  availability: { populate: '*' },
} satisfies Populate;

// --- editorial single types & settings -------------------------------------

const SITE_SETTING = {
  logo: IMAGE,
  logo_inverse: IMAGE,
  brand_mark: IMAGE,
  social_share_image: IMAGE,
  default_programme_hero_image: IMAGE,
  default_seo: SEO,
} satisfies Populate;

const LEGAL = {
  seo: SEO,
  body_html: { populate: '*' },
} satisfies Populate;

const ABOUT_PAGE = {
  seo: SEO,
  content: {
    on: {
      'home.about-card': { populate: { image: IMAGE } },
      'common.videocard': {
        populate: { desktop_image: IMAGE, mobile_image: IMAGE },
      },
      'contact.rp-contact': {
        populate: { cards: { populate: { button: { populate: '*' } } } },
      },
      'common.rich-text': { populate: '*' },
      'common.custom-section': { populate: { image: IMAGE } },
      'common.html-section': { populate: '*' },
      'common.highlight-list': { populate: { items: { populate: '*' } } },
      'college.faq-section': { populate: { faqs: { populate: '*' } } },
    },
  },
} satisfies Populate;

const CONTACT_PAGE = {
  seo: SEO,
  content: {
    on: {
      'common.gmapcard': { populate: '*' },
      'contact.rp-contact': {
        populate: { cards: { populate: { button: { populate: '*' } } } },
      },
      'contact.social-section': {
        populate: {
          button: { populate: '*' },
          sociallinks: { populate: { socials: { fields: ['name', 'link', 'icon'] } } },
        },
      },
      'common.rich-text': { populate: '*' },
      'common.custom-section': { populate: { image: IMAGE } },
      'common.html-section': { populate: '*' },
      'common.highlight-list': { populate: { items: { populate: '*' } } },
      'college.faq-section': { populate: { faqs: { populate: '*' } } },
    },
  },
} satisfies Populate;

const MASTER = {
  image: IMAGE,
  thumbnail: IMAGE,
  download: FILE,
  seo: SEO,
  tags: TAXONOMY,
  courses: TAXONOMY,
  exams: TAXONOMY,
  streams: TAXONOMY,
} satisfies Populate;

const HOME = {
  seo: SEO,
  content: {
    on: {
      'home.banner': {
        populate: {
          image: IMAGE,
          cards: { populate: { image: IMAGE, mob_image: IMAGE } },
        },
      },
      'common.title-description': { populate: '*' },
      'common.citywise': { populate: { cities: { populate: { image: IMAGE } } } },
      'home.testimonial-section': { populate: { testimonials: { populate: { image: IMAGE } } } },
      'home.whychooseus': {
        populate: {
          desktop_image: IMAGE,
          mobile_image: IMAGE,
          cards: { populate: { image: IMAGE, mob_image: IMAGE } },
        },
      },
      'home.key-stats-section': {
        populate: {
          card: { populate: { image: IMAGE, mob_image: IMAGE } },
          stats: { populate: '*' },
        },
      },
      'common.rich-text': { populate: '*' },
      'common.custom-section': { populate: { image: IMAGE } },
      'common.html-section': { populate: '*' },
    },
  },
  hero_slides: {
    populate: {
      desktop_image: IMAGE,
      mobile_image: IMAGE,
      video_file: FILE,
      mobile_video_file: FILE,
      offering_program: { fields: ['slug'] },
      offering_university: { fields: ['slug'] },
    },
  },
  featured_programs: { populate: PROGRAM_HOMEPAGE },
  featured_offerings: {
    populate: { program: { fields: ['slug'] }, university: { fields: ['slug'] } },
  },
  featured_universities: {
    populate: { university: { populate: UNIVERSITY_HOMEPAGE } },
  },
  comparison_offerings: {
    populate: { program: { fields: ['slug'] }, university: { fields: ['slug'] } },
  },
  comparison_universities: {
    populate: { university: { fields: ['name', 'slug'] } },
  },
  spotlight_offering: {
    populate: { program: { fields: ['slug'] }, university: { fields: ['slug'] }, image: IMAGE },
  },
  featured_news: {
    populate: { post: { fields: ['slug'], populate: { image: IMAGE, thumbnail: IMAGE } } },
  },
  featured_blogs: {
    populate: { post: { fields: ['slug'], populate: { image: IMAGE, thumbnail: IMAGE } } },
  },
  featured_mentors: {
    populate: { mentor: { fields: ['slug'] } },
  },
  featured_testimonials: {
    populate: { testimonial: { fields: ['slug'] } },
  },
  service_links: { populate: '*' },
  programs_header: { populate: '*' },
  news_header: { populate: '*' },
  universities_header: { populate: '*' },
  compare_header: { populate: '*' },
  testimonials_header: { populate: '*' },
  mentors_header: { populate: '*' },
  scholarships_header: { populate: '*' },
  exams_header: { populate: '*' },
  qna_header: { populate: '*' },
  faqs_header: { populate: '*' },
  articles_header: { populate: '*' },
  trending_programs: { populate: '*' },
  stats_strip: { populate: '*' },
  course_finder: { populate: { tabs: { populate: '*' } } },
  why_gedu: {
    populate: {
      cards: { populate: '*' },
      comparison_matrix: { populate: '*' },
    },
  },
  why_gedu_cards: { populate: '*' },
  comparison_matrix: { populate: '*' },
  how_it_works: { populate: { steps: { populate: '*' } } },
  how_it_works_steps: { populate: '*' },
  faqs: { populate: '*' },
  bottom_banner: { populate: '*' },
  learning_photo: IMAGE,
  guidance_illustration: IMAGE,
} satisfies Populate;

export const PRESETS = {
  home: { card: HOME, detail: HOME },
  master: { card: MASTER, detail: MASTER },
  'site-setting': { card: SITE_SETTING, detail: SITE_SETTING },
  legal: { card: LEGAL, detail: LEGAL },
  university: { card: UNIVERSITY_CARD, detail: UNIVERSITY_DETAIL, homepage: UNIVERSITY_HOMEPAGE },
  'about-us': { card: ABOUT_PAGE, detail: ABOUT_PAGE },
  'contact-us': { card: CONTACT_PAGE, detail: CONTACT_PAGE },
  program: { card: PROGRAM_CARD, detail: PROGRAM_DETAIL, homepage: PROGRAM_HOMEPAGE },
  course: { card: COURSE_CARD, detail: COURSE_DETAIL },
  examination: { card: EXAMINATION_CARD, detail: EXAMINATION_DETAIL },
  scheme: { card: SCHEME_CARD, detail: SCHEME_DETAIL },
  blog: { card: BLOG_CARD, detail: BLOG_DETAIL },
  'university-content': { card: {}, detail: CONTENT_DETAIL },
  question: { card: QUESTION_CARD, detail: QUESTION_DETAIL },
  'mentor-profile': { card: MENTOR_CARD, detail: MENTOR_DETAIL },
  testimonial: { card: TESTIMONIAL_CARD, detail: TESTIMONIAL_CARD },
  taxonomy: { card: {}, detail: {} },
} as const;

// --- middleware ------------------------------------------------------------

/**
 * Replaces the request's populate with a preset. Deliberately an overwrite and
 * not a merge: merging would leave the door open for a caller to re-introduce
 * the deep traversal this exists to prevent.
 */
export function withPopulate(populate: Populate, homepage?: Populate): Core.MiddlewareHandler {
  return async (ctx, next) => {
    // Only explicitly supported routes accept this named view. The supplied
    // populate is still overwritten, so callers cannot request a deep graph.
    const { view, ...query } = ctx.query;
    ctx.query = {
      ...(homepage ? query : ctx.query),
      populate: (homepage && view === 'homepage' ? homepage : populate) as never,
    };
    await anonymousPublished(ctx, next);
  };
}

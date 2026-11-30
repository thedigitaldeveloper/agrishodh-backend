/**
 * Master Agrishodh CMS Seeder & Database Rebrander.
 *
 * Idempotently upserts & publishes all site settings, homepage configuration,
 * 18+ programmes and their sub-tabs, 77+ universities (including PAU, TNAU, IARI,
 * LPU and all publication-runtime institutions), 8 state pages, 12 exams,
 * 6 scholarships, 12 Q&A threads with answers, mentors, testimonials,
 * legal pages, about-us, contact-us, and social links into Strapi, and performs
 * a safe database-wide brand cleanup to Agrishodh without touching image paths
 * or CSS/DOM hooks.
 *
 * Usage: npx.cmd tsx scripts/seed-agrishodh-full.ts
 */
import { createStrapi, compileStrapi } from '@strapi/strapi';
import { config } from 'dotenv';
import mysql from 'mysql2/promise';
import fs from 'node:fs';
import path from 'node:path';

config({ path: path.resolve(process.cwd(), '.env') });

const FRONTEND_DIR = path.resolve(
  process.cwd(),
  process.env.FRONTEND_DIR || '../agrishodh-frontend'
);
if (!fs.existsSync(FRONTEND_DIR)) {
  throw new Error(
    `FRONTEND_DIR does not exist: ${FRONTEND_DIR}. Set FRONTEND_DIR to the agrishodh-frontend root.`
  );
}
const PROGRAMMES_DIR = path.join(FRONTEND_DIR, 'docs/content/programmes-2026-11-01');
const PUB_RUNTIME_PATH = path.join(
  FRONTEND_DIR,
  'docs/content/universities-2026-10-30/publication-runtime.json'
);

// ---------------------------------------------------------------------------
// Safe Brand Rebrander (preserves /images/agrico/, /uploads/, data-agrico*, etc.)
// ---------------------------------------------------------------------------
const PROTECTED_TOKEN_RE =
  /(?:\/images\/agrico[^\s"'`),]*|\/uploads\/[^\s"'`),]*|agrico-programme-content(?:\.css)?|data-agrico[a-z0-9_-]*|agrico:[a-z0-9_-]+)/gi;

export function rebrandText(input: string): string {
  if (!input || typeof input !== 'string') return input;

  const stash: string[] = [];
  let text = input.replace(PROTECTED_TOKEN_RE, (match) => {
    const token = `__PROTECTED_TOKEN_${stash.length}__`;
    stash.push(match);
    return token;
  });

  text = text
    .replace(/admissions@agrico\.in/gi, 'admissions@agrishodh.com')
    .replace(/https?:\/\/(?:www\.)?agrico\.in/gi, 'https://agrishodh.com')
    .replace(/\bagrico\.in\b/gi, 'agrishodh.com')
    .replace(/\bFrom the RS blog\b/gi, 'From the Agrishodh blog')
    .replace(/\bRS Education\b/gi, 'Agrishodh')
    .replace(/\bRS blog\b/gi, 'Agrishodh blog')
    .replace(/\bGeduConnect\b/gi, 'Agrishodh')
    .replace(/\bGedu\b/g, 'Agrishodh')
    .replace(/\bCollegeVidya\b/gi, 'Agrishodh')
    .replace(/\bAgrico\b/g, 'Agrishodh')
    .replace(/\bagrico\b/g, 'agrishodh');

  return text.replace(/__PROTECTED_TOKEN_(\d+)__/g, (_, idx) => stash[Number(idx)] ?? '');
}

function rebrandDeep<T>(val: T): T {
  if (typeof val === 'string') return rebrandText(val) as unknown as T;
  if (Array.isArray(val)) return val.map((item) => rebrandDeep(item)) as unknown as T;
  if (val && typeof val === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(val as Record<string, unknown>)) {
      out[k] = rebrandDeep(v);
    }
    return out as T;
  }
  return val;
}

// ---------------------------------------------------------------------------
// Strapi Rich Text Blocks Helpers
// ---------------------------------------------------------------------------
const pBlock = (text: string) => ({
  type: 'paragraph',
  children: [{ type: 'text', text }],
});

const h2Block = (text: string) => ({
  type: 'heading',
  level: 2,
  children: [{ type: 'text', text }],
});

const ulBlock = (items: string[]) => ({
  type: 'list',
  format: 'unordered',
  children: items.map((item) => ({
    type: 'list-item',
    children: [{ type: 'text', text: item }],
  })),
});

const blocks = (...texts: string[]) => texts.filter(Boolean).map(pBlock);

/** Explicit { documentId } wrapper avoids Strapi 5 parseInt() bug on digit-prefixed documentIds. */
const ref = (documentId: string) => ({ documentId });
const refs = (documentIds: string[]) => documentIds.map((documentId) => ({ documentId }));

// ---------------------------------------------------------------------------
// Source Datasets (Synced with agrishodh-frontend & Rebranded to Agrishodh)
// ---------------------------------------------------------------------------
interface ProgrammeMeta {
  id: string;
  slug: string;
  name: string;
  shortName: string;
  navName: string;
  level: 'Undergraduate' | 'Postgraduate' | 'Diploma';
  duration: string;
  description: string;
  focus: string;
  subjects: string;
  practical: string;
  careers: string;
  topics: { title: string; description: string; art: number }[];
  source: string;
}

const HOME_PROGRAMMES: ProgrammeMeta[] = [
  {
    id: 'agriculture',
    slug: 'bsc-agriculture',
    name: 'B.Sc. (Hons.) Agriculture',
    shortName: 'B.Sc. Agriculture',
    navName: 'B.Sc. Agriculture',
    level: 'Undergraduate',
    duration: '4 years',
    description:
      'Study agricultural sciences and living systems. Build an understanding of plants, soil and the science behind sustainable agriculture.',
    focus: 'Agricultural sciences',
    subjects: 'Plant, soil & crop sciences',
    practical: 'Laboratory & field studies',
    careers: 'Research, extension & agribusiness',
    topics: [
      { title: 'Plant & crop science', description: 'Plant biology, crop science and agricultural systems.', art: 6 },
      { title: 'Soil science', description: 'Soil health, natural resources and the living environment.', art: 1 },
      { title: 'Practical learning', description: 'Laboratory studies, observation and guided field projects.', art: 3 },
    ],
    source: 'https://tnau.ac.in/b-sc-hons-agriculture-english-tamil/',
  },
  {
    id: 'engineering',
    slug: 'btech-agricultural-engineering',
    name: 'B.Tech. Agricultural Engineering',
    shortName: 'Agricultural Engineering',
    navName: 'Agri Engineering',
    level: 'Undergraduate',
    duration: '4 years',
    description:
      'Apply engineering principles to solve real problems in farming, water management, post-harvest and food systems.',
    focus: 'Engineering applications',
    subjects: 'Machinery, water & food systems',
    practical: 'Design labs & technical projects',
    careers: 'Engineering, irrigation & processing',
    topics: [
      { title: 'Farm machinery', description: 'Design and operation of farm machinery and equipment.', art: 0 },
      { title: 'Soil & water', description: 'Irrigation, water resources and land development.', art: 1 },
      { title: 'Food processing', description: 'Post-harvest technology and food process engineering.', art: 2 },
    ],
    source: 'https://tnau.ac.in/b-tech-agricultural-engineering/',
  },
  {
    id: 'horticulture',
    slug: 'bsc-horticulture',
    name: 'B.Sc. (Hons.) Horticulture',
    shortName: 'B.Sc. Horticulture',
    navName: 'Horticulture',
    level: 'Undergraduate',
    duration: '4 years',
    description:
      'Explore horticultural science, plant development and the knowledge behind productive, sustainable growing systems.',
    focus: 'Horticultural sciences',
    subjects: 'Plant development & horticultural systems',
    practical: 'Laboratory, nursery & field learning',
    careers: 'Research, horticulture & enterprise',
    topics: [
      { title: 'Plant development', description: 'Understand how horticultural plants grow and develop.', art: 3 },
      { title: 'Growing systems', description: 'Study propagation, resource use and protected cultivation.', art: 4 },
      { title: 'Field studies', description: 'Connect scientific understanding with practical observations.', art: 6 },
    ],
    source: 'https://tnau.ac.in/bachelors-degree/',
  },
  {
    id: 'agribusiness',
    slug: 'mba-agribusiness',
    name: 'MBA Agribusiness',
    shortName: 'MBA Agribusiness',
    navName: 'Agribusiness',
    level: 'Postgraduate',
    duration: 'Programme-specific',
    description:
      'Learn business and management for the agricultural sector, connecting agricultural knowledge with markets, supply chains and enterprise.',
    focus: 'Business & management',
    subjects: 'Management & supply chains',
    practical: 'Case studies & business projects',
    careers: 'Business & enterprise',
    topics: [
      { title: 'Management', description: 'Explore strategy, decision-making and agricultural enterprise.', art: 8 },
      { title: 'Supply chains', description: 'Understand agricultural markets and food value chains.', art: 2 },
      { title: 'Business projects', description: 'Apply your learning through case studies and practical work.', art: 7 },
    ],
    source: 'https://tnau.ac.in/masters/',
  },
  {
    id: 'agronomy',
    slug: 'msc-agronomy',
    name: 'M.Sc. (Agriculture) Agronomy',
    shortName: 'M.Sc. Agronomy',
    navName: 'Agronomy',
    level: 'Postgraduate',
    duration: 'Programme-specific',
    description:
      'Deepen your understanding of crop production, agricultural resources and research through postgraduate study in agronomy.',
    focus: 'Advanced agricultural sciences',
    subjects: 'Crop production & resource management',
    practical: 'Research & field investigations',
    careers: 'Research, teaching & agricultural sciences',
    topics: [
      { title: 'Crop studies', description: 'Explore crop production and the science of agricultural systems.', art: 6 },
      { title: 'Resource management', description: 'Study soil, water and sustainable agricultural resources.', art: 1 },
      { title: 'Research', description: 'Build skills in scientific investigation and field studies.', art: 3 },
    ],
    source: 'https://tnau.ac.in/masters/',
  },
  {
    id: 'diploma',
    slug: 'diploma-agriculture',
    name: 'Diploma in Agriculture',
    shortName: 'Agriculture Diploma',
    navName: 'Agriculture Diploma',
    level: 'Diploma',
    duration: 'Check institute details',
    description:
      'Explore a practical introduction to agriculture. Check the curriculum, entry requirements and study duration with the institute you choose.',
    focus: 'Agricultural foundations',
    subjects: 'Agricultural practices & foundations',
    practical: 'Practical and field-based learning',
    careers: 'Explore programme-specific opportunities',
    topics: [
      { title: 'Foundations', description: 'Develop an introduction to agricultural subjects.', art: 3 },
      { title: 'Practical study', description: 'Explore hands-on learning in agricultural practices.', art: 6 },
      { title: 'Your next step', description: 'Check progression opportunities and institute requirements.', art: 8 },
    ],
    source: 'https://tnau.ac.in/',
  },
];

const HOME_FAQS = [
  {
    question: 'Agriculture or Agricultural Engineering: how do I choose?',
    answer:
      'It depends on your interests. If you enjoy biological sciences, plant and soil systems, and working with living systems, B.Sc. Agriculture may be a good fit. If you are more interested in engineering, design and technical solutions for farming, water or food systems, Agricultural Engineering could be the right choice. Compare the actual curriculum and entry requirements at each university.',
  },
  {
    question: 'What should I compare across universities?',
    answer:
      'Look at the programme curriculum, practical learning, laboratories, faculty, campus facilities, location and total cost. Check published information and ask the university about projects, field visits and student support before making your shortlist.',
  },
  {
    question: 'Where can I check current admission requirements?',
    answer:
      'Use the official university admissions website and, where relevant, the official ICAR or examination portal. Eligibility, subject requirements, application routes and deadlines can differ between programmes and institutions.',
  },
  {
    question: 'Can I speak to a counsellor?',
    answer:
      'Yes. Use the callback form below and choose the programme you are interested in. A counsellor can help you understand your options, compare universities and prepare questions for the admission process.',
  },
];

const HOME_GUIDES = [
  {
    id: 'degree-choice',
    number: '01',
    title: 'Choosing your agriculture degree',
    description: 'Understand subject areas, learning styles and career paths to find the right fit.',
    art: 3,
    sections: [
      {
        title: 'Start with how you like to learn',
        text: 'Agriculture programmes explore plants, soil, crop systems and agricultural sciences. Agricultural Engineering applies engineering to machinery, water resources, processing and agricultural systems. Read the actual course structure rather than deciding from a degree name alone.',
      },
      {
        title: 'Compare the learning experience',
        text: 'Ask about laboratory work, field studies, design projects, research opportunities and assessment. A programme should connect your interests with the kind of work you want to explore.',
      },
      {
        title: 'Check your next step',
        text: 'Confirm current entry requirements, subject combinations and admission routes with the institution. Keep a shortlist and talk through any questions with a counsellor.',
      },
    ],
    source: 'https://tnau.ac.in/bachelors-degree/',
  },
  {
    id: 'university-learning',
    number: '02',
    title: 'Comparing university learning',
    description: 'Look at curricula, practical learning, campus facilities and compare your options.',
    art: 4,
    sections: [
      {
        title: 'Look beyond the name',
        text: 'Compare the exact programme offered, its curriculum, campus and study format. Universities can offer different specialisations and practical opportunities even when the degree names are similar.',
      },
      {
        title: 'Ask useful questions',
        text: 'What laboratory and workshop facilities are used? Are there field visits or student projects? How is practical learning assessed? Ask for current information about accommodation, accessibility and student support as well.',
      },
      {
        title: 'Build a consistent shortlist',
        text: 'Write down your priorities and compare institutions against the same criteria. Verify fees, recognition and current admission details directly with the institution before submitting an application.',
      },
    ],
    source: 'https://icar.gov.in/en',
  },
  {
    id: 'counselling',
    number: '03',
    title: 'Preparing for counselling',
    description: 'Know what to ask, what to prepare and how to make the most of your counselling session.',
    art: 5,
    sections: [
      {
        title: 'Bring your starting point',
        text: 'Note your subjects, academic background, course interests and preferred locations. You do not need to have every answer ready before asking for guidance.',
      },
      {
        title: 'Prepare your questions',
        text: 'Write down what you want to understand about eligibility, curriculum, university options, costs and the application process. Keep any published university information handy.',
      },
      {
        title: 'Leave with a practical next step',
        text: 'A useful session should help you make a shortlist and identify what to verify next. Counselling offers guidance; final admission decisions and eligibility requirements belong to the relevant institution or authority.',
      },
    ],
    source: 'https://icar.gov.in/en',
  },
];

const ADMISSION_RESOURCES = [
  {
    title: 'CUET (UG) & ICAR',
    description: 'Official undergraduate admission information',
    href: 'https://www.icar.gov.in/en/public-notice-and-information-bulletin-cuet-icar-ug-2026',
  },
  {
    title: 'University admissions',
    description: 'Programme-specific admission requirements',
    href: 'https://tnau.ac.in/',
  },
  {
    title: 'ICAR resources',
    description: 'Agricultural education and official updates',
    href: 'https://icar.gov.in/en',
  },
];

const FLAGSHIP_UNIVERSITY_GUIDES = [
  {
    slug: 'punjab-agricultural-university',
    name: 'Punjab Agricultural University',
    mark: 'PAU',
    city: 'Ludhiana',
    state: 'Punjab',
    ownershipSlug: 'state-agricultural-university',
    ownershipName: 'State Agricultural University (SAU)',
    established: 1962,
    address: 'Ferozepur Road, Ludhiana, Punjab – 141004',
    approvals: ['ICAR Accredited (Grade A)', 'UGC Recognised', 'AIU Member'],
    rankings: ['NIRF Agriculture & Allied Sectors #3', 'ICAR State Agricultural University Rank #2'],
    highlights: [
      { key: 'Campus Area', value: '1,510 Acres (Ludhiana Main Campus) + 18 Regional Research Stations' },
      {
        key: 'Constituent Colleges',
        value: '6 Colleges (Agriculture, Agricultural Engineering, Horticulture & Forestry, Community Science, Basic Sciences, Agribusiness)',
      },
      { key: 'Entrance Exams', value: 'PAU CET / AAT / MET & ICAR AIEEA (UG/PG/PhD 15%–20% Quota)' },
      { key: 'Practical Training', value: '20-Week RAWE + Agro-Industrial Attachment + Experimental Seed Farms' },
      { key: 'Typical Annual Tuition', value: '₹42,000 – ₹78,000 / year (Subsidised Government SAU Schedule)' },
      {
        key: 'Flagship Recruiters',
        value: 'Punjab State Dept. of Agriculture, IFFCO, Syngenta, Bayer, John Deere, Mahindra Agri, NABARD',
      },
    ],
    source: 'https://pau.edu/',
    admissions: 'https://www.pau.edu/index.php?_act=manageEvent&DO=addmission',
    description:
      'Founded in 1962 on the land-grant model and widely recognised as the cradle of India’s Green Revolution, Punjab Agricultural University (PAU), Ludhiana spans 1,510 acres of experimental farms, precision-agriculture laboratories, and six constituent colleges.',
    programmeSlugs: [
      'bsc-agriculture',
      'btech-agricultural-engineering',
      'bsc-horticulture',
      'mba-agribusiness',
      'msc-agronomy',
      'msc-genetics-plant-breeding',
      'msc-soil-science',
    ],
    sections: [
      {
        id: 'overview',
        heading: 'Institutional Legacy & Academic Structure',
        paragraphs: [
          'Established in 1962 and formally inaugurated by Prime Minister Pandit Jawaharlal Nehru, Punjab Agricultural University (PAU), Ludhiana spearheaded the high-yielding wheat and paddy varietal breakthroughs that defined India’s Green Revolution. Modelled on the American land-grant university system, PAU integrates resident instruction, applied crop and livestock research, and frontline farmer extension across Punjab through 18 Krishi Vigyan Kendras (KVKs) and regional research stations.',
          'The Ludhiana campus houses six constituent colleges: the College of Agriculture, College of Horticulture and Forestry, College of Agricultural Engineering and Technology (COAET), College of Basic Sciences and Humanities, College of Community Science, and the School of Business Studies (Agribusiness Management).',
        ],
      },
      {
        id: 'admission-routes',
        heading: 'Admission Pathways & Entrance Examinations',
        paragraphs: [
          'Admissions follow merit and entrance test channels across state domicile and ICAR all-India seats.',
        ],
        bullets: [
          'B.Sc. (Hons.) Agriculture & B.Sc. (Hons.) Horticulture (4-Year & 6-Year Programmes): Punjab domicile candidates are admitted through the PAU Common Entrance Test (CET) and Agriculture Aptitude Test (AAT), while 20% of seats are filled on an all-India basis via CUET (ICAR-UG) counselling.',
          'B.Tech. Agricultural Engineering: Admission is conducted via JEE (Main) merit and CUET (ICAR-UG) all-India quota seats.',
          'M.Sc. Agriculture, MBA (Agribusiness) & Ph.D. Programmes: Admissions are through the PAU Master’s Entrance Test (MET) and ICAR AIEEA (PG) / AICE-JRF/SRF.',
        ],
      },
      {
        id: 'practical-training',
        heading: 'Experimental Farms, Laboratories & RAWE Training',
        paragraphs: [
          'Undergraduate students complete a mandatory 1-year experiential training module combining Rural Agricultural Work Experience (RAWE) in adopted Punjab villages with Experiential Learning Units (ELUs) in seed production, tissue culture, mushroom cultivation, bio-fertiliser formulation, and protected cultivation.',
        ],
      },
    ],
  },
  {
    slug: 'tamil-nadu-agricultural-university',
    name: 'Tamil Nadu Agricultural University',
    mark: 'TNAU',
    city: 'Coimbatore',
    state: 'Tamil Nadu',
    ownershipSlug: 'state-agricultural-university',
    ownershipName: 'State Agricultural University (SAU)',
    established: 1971,
    address: 'Lawley Road, Coimbatore, Tamil Nadu – 641003',
    approvals: ['ICAR Accredited (Grade A)', 'UGC Recognised', 'AICTE Approved (B.Tech)'],
    rankings: ['NIRF Agriculture & Allied Sectors #4', 'Southern India’s Premier Multi-Campus SAU'],
    highlights: [
      { key: 'Campus Network', value: '18 Constituent Colleges + 40 Research Stations across Tamil Nadu' },
      { key: 'Flagship Campus', value: 'Coimbatore Main Campus (1,300+ Acres Botanical Gardens & Experimental Fields)' },
      { key: 'UG & PG Programmes', value: '14 UG Degree Programmes, 33 Master’s Disciplines & 28 Doctoral Specialisations' },
      { key: 'Admission Route', value: 'TNAU Single-Window Class 12 Academic Merit Counselling + 20% ICAR UG Quota' },
      { key: 'Typical Annual Tuition', value: '₹36,000 – ₹65,000 / year (Regular Seat) | Self-Supporting Quota Available' },
      { key: 'Career & Research', value: 'TNPSC Agricultural Officer (AO/HO), Seed & Biotech MNCs, Agri-Export & Plantation Sector' },
    ],
    source: 'https://tnau.ac.in/',
    admissions: 'https://tnau.ucanapply.com/',
    description:
      'Tracing its academic heritage to the Madras Agricultural School (1868) and the Coimbatore Agricultural College & Research Institute (1906), Tamil Nadu Agricultural University (TNAU), Coimbatore operates 18 constituent colleges and 40 research stations across every agro-climatic zone of Tamil Nadu.',
    programmeSlugs: [
      'bsc-agriculture',
      'btech-agricultural-engineering',
      'bsc-horticulture',
      'bsc-agribusiness',
      'mba-agribusiness',
      'msc-agronomy',
      'msc-entomology',
      'msc-plant-pathology',
      'diploma-agriculture',
    ],
    sections: [
      {
        id: 'overview',
        heading: 'Heritage & Multi-Campus Network Across Tamil Nadu',
        paragraphs: [
          'With roots dating back to 1868 in Saidapet (Chennai) and relocated to Coimbatore in 1906, Tamil Nadu Agricultural University (TNAU) became a statutory State Agricultural University in 1971. Today, TNAU coordinates 18 constituent colleges alongside 28 affiliated colleges and 40 specialized research stations.',
        ],
      },
      {
        id: 'admission-routes',
        heading: 'Undergraduate, Postgraduate & Diploma Pathways',
        paragraphs: ['TNAU admits candidates through state single-window counselling and ICAR central quotas.'],
        bullets: [
          'Undergraduate Admissions: State quota admissions for B.Sc. (Hons.) Agriculture, Horticulture, B.Tech. Agricultural Engineering, and Agribusiness Management use TNAU online counselling based on normalized Class 12 marks, alongside ICAR quota seats filled via CUET (ICAR-UG).',
          'Postgraduate & Doctoral Admissions: Conducted via TNAU PG/Ph.D. Entrance Examination and ICAR AIEEA (PG) / AICE-JRF/SRF across 33 Master’s and 28 Doctoral departments.',
          'Diploma in Agriculture & Horticulture: 2-year hands-on technical diplomas delivered in Tamil and English mediums across TNAU institutes and polytechnics.',
        ],
      },
      {
        id: 'research-placements',
        heading: 'Research Strengths, Plant Breeding & Placement Ecosystem',
        paragraphs: [
          'TNAU has released over 850 high-yielding crop varieties and hybrids in rice, millets, pulses, oilseeds, cotton, sugarcane, and horticultural crops. Graduates record strong outcomes in TNPSC Agricultural Officer / Horticultural Officer cadres, nationalised banks (IBPS AFO), seed and crop-protection firms, and agricultural fellowships.',
        ],
      },
    ],
  },
  {
    slug: 'indian-agricultural-research-institute',
    name: 'ICAR–Indian Agricultural Research Institute',
    mark: 'IARI',
    city: 'New Delhi',
    state: 'Delhi',
    ownershipSlug: 'central-icar-deemed-university',
    ownershipName: 'Central / ICAR Deemed University',
    established: 1905,
    address: 'Pusa Campus, Hillside Road, New Delhi – 110012',
    approvals: ['ICAR Deemed-to-be University', 'UGC Section 3 Recognised', 'NAAC Accredited'],
    rankings: ['NIRF Agriculture & Allied Sectors #1 (Rank 1 Nationwide)', 'India’s Flagship National Agricultural Research Institute'],
    highlights: [
      { key: 'National Ranking', value: 'Ranked #1 in India in NIRF Agriculture & Allied Sectors Category' },
      { key: 'Campus Area', value: '1,250-Acre Pusa Campus in New Delhi + 20 Regional Hubs & Mega-University Network' },
      { key: 'Academic Schools', value: '26 Postgraduate & Doctoral Divisions + B.Sc. (Hons.) Agriculture (Launched under NEP 2020)' },
      { key: 'Admission Route', value: '100% All-India Merit via CUET (ICAR-UG), ICAR AIEEA (PG) & ICAR AICE-JRF/SRF' },
      { key: 'Student Fellowships', value: 'IARI Merit Scholarship, ICAR JRF (₹12,640/mo) & ICAR SRF (₹31,000–₹35,000/mo)' },
      { key: 'Global Research Facilities', value: 'National Phytotron Facility, Nanaji Deshmukh Plant Phenomics Centre, Discovery Centre' },
    ],
    source: 'https://www.iari.res.in/',
    admissions: 'https://www.iari.res.in/en/pg-school.html',
    description:
      'Ranked #1 in India for Agriculture and Allied Sectors (NIRF), ICAR–Indian Agricultural Research Institute (IARI, Pusa Campus, New Delhi) is India’s flagship Deemed-to-be University for agricultural education, plant breeding, agronomy, and advanced crop sciences.',
    programmeSlugs: [
      'bsc-agriculture',
      'msc-agronomy',
      'msc-genetics-plant-breeding',
      'msc-entomology',
      'msc-plant-pathology',
      'msc-soil-science',
      'msc-agricultural-economics',
      'msc-agricultural-extension',
      'msc-fruit-science',
      'msc-vegetable-science',
      'msc-floriculture-landscaping',
    ],
    sections: [
      {
        id: 'overview',
        heading: 'India’s #1 Agricultural Research & Deemed University (Pusa Institute)',
        paragraphs: [
          'Originally established in 1905 at Pusa (Bihar) and relocated to its iconic 1,250-acre Pusa Campus in New Delhi in 1936, ICAR–Indian Agricultural Research Institute (IARI) was granted Deemed-to-be University status under the UGC Act in 1958. Consistently ranked #1 in India under the NIRF Agriculture and Allied Sectors category, IARI is globally renowned for breeding Pusa Basmati rice varieties and high-yielding wheat, mustard, and vegetable cultivars.',
        ],
      },
      {
        id: 'academic-programmes',
        heading: 'Academic Programmes & 100% All-India Entrance',
        paragraphs: ['All admissions at IARI are conducted strictly on all-India merit through NTA and ICAR examinations.'],
        bullets: [
          'B.Sc. (Hons.) Agriculture & B.Sc. (Hons.) Community Science: Launched under the NEP 2020 framework across IARI New Delhi and its hub institutes, admitted exclusively through CUET (ICAR-UG) all-India merit.',
          'M.Sc. / M.Tech. across 26 Divisions: Including Agronomy, Genetics & Plant Breeding, Soil Science, Entomology, Plant Pathology, Agricultural Economics, Extension, Fruit Science, Vegetable Science, and Floriculture via ICAR AIEEA (PG).',
          'Ph.D. Programmes: Admitted via ICAR AICE-JRF/SRF (Ph.D.) with full institutional and ICAR fellowships.',
        ],
      },
      {
        id: 'research-facilities',
        heading: 'World-Class Research Infrastructure & Fellowships',
        paragraphs: [
          'Students train directly inside national reference facilities including the National Phytotron Facility, the Nanaji Deshmukh National Plant Phenomics Facility, the National Institute for Plant Biotechnology (NIPB), and precision experimental farms.',
        ],
      },
    ],
  },
  {
    slug: 'lovely-professional-university',
    name: 'Lovely Professional University',
    mark: 'LPU',
    city: 'Phagwara',
    state: 'Punjab',
    ownershipSlug: 'private-university',
    ownershipName: 'Private University (ICAR Accredited School of Agriculture)',
    established: 2005,
    address: 'Jalandhar–Delhi G.T. Road, Phagwara, Punjab – 144411',
    approvals: ['ICAR Accredited (School of Agriculture)', 'UGC Recognised', 'NAAC A++ Grade'],
    rankings: ['NIRF Agriculture & Allied Sectors #16', 'First Private University in India to Receive ICAR Accreditation'],
    highlights: [
      { key: 'ICAR Milestone', value: 'First Private University School of Agriculture in India Accredited by ICAR (NAEAB)' },
      { key: 'Agricultural Farm Area', value: '250+ Acres Dedicated Polyhouse, Hydroponic, Orchard & Field Research Farms' },
      { key: 'Programmes Offered', value: 'B.Sc. (Hons.) Agriculture, M.Sc. Agronomy, M.Sc. Genetics & Plant Breeding, Horticulture & Agribusiness' },
      { key: 'Admission & Scholarships', value: 'LPUNEST / CUET Merit with up to 50% Tuition Scholarship Slabs' },
      { key: 'Typical Annual Tuition', value: '₹1,60,000 – ₹2,40,000 / year (Before LPUNEST / CUET Merit Scholarship)' },
      { key: 'Placement & AgTech Links', value: 'Syngenta, Dhanuka Agritech, Bayer, Ninjacart, DeHaat, ITC Agri Business' },
    ],
    source: 'https://www.lpu.in/schools/agriculture/',
    admissions: 'https://www.lpu.in/admission/',
    description:
      'Lovely Professional University (LPU), Phagwara houses the first private School of Agriculture in India to receive ICAR accreditation, featuring 250+ acres of experimental farms, polyhouses, digital-agriculture labs, and Deans’ Committee curriculum alignment.',
    programmeSlugs: [
      'bsc-agriculture',
      'bsc-horticulture',
      'mba-agribusiness',
      'msc-agronomy',
      'msc-genetics-plant-breeding',
    ],
    sections: [],
  },
];

// ---------------------------------------------------------------------------
// Examinations Dataset (from exam.ts FALLBACK_EXAMS + enrichLocalExam)
// ---------------------------------------------------------------------------
const EXAMS_DATA = [
  {
    name: 'CUET (ICAR-UG)',
    slug: 'icar-cuet-ug',
    full_name: 'Common University Entrance Test — ICAR All India Entrance Examination for Admission (UG)',
    exam_mode: 'Online',
    exam_level: 'National (Undergraduate)',
    conducting_body: 'National Testing Agency (NTA) & ICAR',
    official_website: 'https://exams.nta.ac.in/CUET-UG/',
    form_start_date: '2026-02-27T00:00:00.000Z',
    form_closing_date: '2026-04-05T00:00:00.000Z',
    admit_card_date: '2026-05-10T00:00:00.000Z',
    examination_date: '2026-05-15T00:00:00.000Z',
    registration_fee: '₹1,000 (General) / ₹900 (OBC-NCL/EWS) / ₹800 (SC/ST/PwBD)',
    position: 1,
    streamSlugs: ['agriculture', 'agricultural-engineering', 'horticulture'],
    courseSlugs: ['bsc-agriculture', 'btech-agricultural-engineering', 'bsc-horticulture'],
    universitySlugs: [
      'punjab-agricultural-university',
      'tamil-nadu-agricultural-university',
      'indian-agricultural-research-institute',
      'lovely-professional-university',
      'chandigarh-university',
      'centurion-university-of-technology-and-management',
    ],
    description:
      'CUET (ICAR-UG) is conducted by the National Testing Agency (NTA) for admission to 20% All-India Quota seats across 63+ State Agricultural Universities (SAUs) and 100% seats at Central Agricultural Universities (RLBCAU Jhansi, RPCAU Pusa, CAU Imphal) and ICAR Deemed Universities (IARI, NDRI, IVRI, CIFE) across 11 undergraduate degree programmes including B.Sc. (Hons.) Agriculture, Horticulture, Forestry, Community Science, Sericulture, B.F.Sc., B.Tech. Agricultural Engineering, Dairy Technology, and Food Technology.',
    eligibility:
      '10+2 or equivalent with Physics, Chemistry, and Biology/Mathematics/Agriculture from a recognised board with at least 50% aggregate marks (40% for SC/ST/PwBD). Minimum age: 16 years as on 31 August of the admission year.',
    important_links: [
      { name: 'Official NTA CUET (UG) Portal', link: 'https://exams.nta.ac.in/CUET-UG/', target: '_blank', type: 'external' },
      { name: 'ICAR Online Counselling Portal', link: 'https://icaradmission.in/', target: '_blank', type: 'external' },
      { name: 'Indian Council of Agricultural Research (ICAR)', link: 'https://icar.gov.in/en', target: '_blank', type: 'external' },
    ],
  },
  {
    name: 'ICAR AIEEA (PG)',
    slug: 'icar-aieea-pg',
    full_name: 'ICAR All India Entrance Examination for Admission to Master’s Degree Programmes',
    exam_mode: 'Online',
    exam_level: 'National (Postgraduate)',
    conducting_body: 'National Testing Agency (NTA) & ICAR',
    official_website: 'https://exams.nta.ac.in/ICAR/',
    form_start_date: '2026-04-11T00:00:00.000Z',
    form_closing_date: '2026-05-11T00:00:00.000Z',
    admit_card_date: '2026-06-20T00:00:00.000Z',
    examination_date: '2026-06-29T00:00:00.000Z',
    registration_fee: '₹1,200 (General/OBC-NCL/EWS) / ₹625 (SC/ST/PwBD)',
    position: 2,
    streamSlugs: ['agriculture', 'agricultural-engineering', 'horticulture'],
    courseSlugs: ['msc-agriculture'],
    universitySlugs: [
      'indian-agricultural-research-institute',
      'punjab-agricultural-university',
      'tamil-nadu-agricultural-university',
      'lovely-professional-university',
      'siksha-o-anusandhan',
    ],
    description:
      'ICAR AIEEA (PG) is the national computer-based entrance test conducted by NTA for admission to 30% All-India Quota seats in Master’s degree programmes (M.Sc. Agriculture, Horticulture, Forestry, M.Tech. Agricultural Engineering, M.V.Sc., M.F.Sc.) at State and Central Agricultural Universities, and 100% seats at ICAR Deemed Universities (IARI, IVRI, NDRI, CIFE). Top qualifiers also receive the ICAR PG Scholarship (₹12,640/month) or National Talent Scholarship (₹5,000/month).',
    eligibility:
      'Four-year Bachelor’s degree (10+2+4 system) in Agriculture, Horticulture, Forestry, Agricultural Engineering, Veterinary Science, Fisheries or allied disciplines from an ICAR-accredited institution with minimum 6.00/10.00 OGPA (5.50/10.00 for SC/ST/PwBD).',
    important_links: [
      { name: 'NTA ICAR AIEEA (PG) Portal', link: 'https://exams.nta.ac.in/ICAR/', target: '_blank', type: 'external' },
      { name: 'ICAR Admission & Counselling Portal', link: 'https://icaradmission.in/', target: '_blank', type: 'external' },
    ],
  },
  {
    name: 'ICAR AICE-JRF/SRF (Ph.D.)',
    slug: 'icar-aice-jrf-srf',
    full_name: 'ICAR All India Competitive Examination for JRF/SRF (Ph.D.) Admissions',
    exam_mode: 'Online',
    exam_level: 'National (Doctoral)',
    conducting_body: 'National Testing Agency (NTA) & ICAR',
    official_website: 'https://exams.nta.ac.in/ICAR/',
    form_start_date: '2026-04-11T00:00:00.000Z',
    form_closing_date: '2026-05-11T00:00:00.000Z',
    admit_card_date: '2026-06-20T00:00:00.000Z',
    examination_date: '2026-06-29T00:00:00.000Z',
    registration_fee: '₹1,900 (General/OBC-NCL/EWS) / ₹975 (SC/ST/PwBD)',
    position: 3,
    streamSlugs: ['agriculture'],
    courseSlugs: ['msc-agriculture'],
    universitySlugs: [
      'indian-agricultural-research-institute',
      'punjab-agricultural-university',
      'tamil-nadu-agricultural-university',
    ],
    description:
      'ICAR AICE-JRF/SRF (Ph.D.) is the national doctoral entrance examination for admission to Ph.D. programmes in 72+ specialised disciplines of Crop Sciences, Horticulture, Natural Resource Management, Agricultural Engineering, Animal & Veterinary Sciences, Fisheries, and Agricultural Economics across ICAR Deemed Universities and SAUs.',
    eligibility:
      'Master’s degree in the concerned agricultural/allied discipline under the 10+2+4+2 system from an ICAR-aligned institution with minimum 6.50/10.00 OGPA (5.50/10.00 for SC/ST/PwBD).',
    important_links: [{ name: 'NTA ICAR Portal', link: 'https://exams.nta.ac.in/ICAR/', target: '_blank', type: 'external' }],
  },
  {
    name: 'NEET-UG (VCI B.V.Sc. Quota)',
    slug: 'neet-ug-veterinary',
    full_name: 'National Eligibility cum Entrance Test (UG) — Veterinary Council of India 15% All-India Quota',
    exam_mode: 'Offline',
    exam_level: 'National (Veterinary UG)',
    conducting_body: 'NTA & Veterinary Council of India (VCI)',
    official_website: 'https://vci.admissions.nic.in/',
    form_start_date: '2026-02-09T00:00:00.000Z',
    form_closing_date: '2026-03-16T00:00:00.000Z',
    admit_card_date: '2026-05-01T00:00:00.000Z',
    examination_date: '2026-05-04T00:00:00.000Z',
    registration_fee: '₹1,700 (General) / ₹1,600 (EWS/OBC-NCL) / ₹1,000 (SC/ST/PwBD)',
    position: 4,
    streamSlugs: ['veterinary-science-animal-husbandry'],
    courseSlugs: ['bvsc-animal-husbandry'],
    universitySlugs: ['khalsa-college-of-veterinary-and-animal-sciences'],
    description:
      'NEET-UG scores are used by the Veterinary Council of India (VCI) for counselling to 15% All-India Quota seats in the 5.5-year Bachelor of Veterinary Science & Animal Husbandry (B.V.Sc. & A.H.) degree across all VCI-recognised Government and Private Veterinary Colleges in India, as well as several state veterinary counselling boards.',
    eligibility:
      '10+2 with Physics, Chemistry, Biology/Biotechnology and English with minimum 50% marks in PCB combined (47.5% for reserved categories as per VCI MSVE regulations). Minimum age: 17 years as on 31 December.',
    important_links: [
      { name: 'VCI All-India Veterinary Counselling', link: 'https://vci.admissions.nic.in/', target: '_blank', type: 'external' },
      { name: 'NTA NEET (UG) Official Portal', link: 'https://exams.nta.ac.in/NEET/', target: '_blank', type: 'external' },
    ],
  },
  {
    name: 'UPCATET',
    slug: 'upcatet',
    full_name: 'Uttar Pradesh Combined Agriculture and Technology Entrance Test',
    exam_mode: 'Offline',
    exam_level: 'State (Uttar Pradesh)',
    conducting_body: 'UP State Agricultural Universities (Rotational)',
    official_website: 'https://upcatet.org/',
    form_start_date: '2026-03-17T00:00:00.000Z',
    form_closing_date: '2026-05-07T00:00:00.000Z',
    admit_card_date: '2026-05-27T00:00:00.000Z',
    examination_date: '2026-06-11T00:00:00.000Z',
    registration_fee: '₹1,350 (General/OBC/EWS) / ₹1,100 (SC/ST)',
    position: 5,
    streamSlugs: ['agriculture', 'agricultural-engineering'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['udai-pratap-college', 'tilak-dhari-pg-college'],
    description:
      'UPCATET is the joint state entrance test conducted on a rotational basis by Uttar Pradesh’s five State Agricultural Universities — CSAUA&T Kanpur, ANDUA&T Ayodhya, SVPUA&T Meerut, BUAT Banda, and MGUAT Kushinagar — for UG, PG, and Ph.D. admissions in Agriculture, Horticulture, Forestry, Veterinary Science, Fisheries, Dairy & Agricultural Engineering.',
    eligibility:
      'Uttar Pradesh domicile criteria apply for state quota seats; 10+2 in PAG / PCB / PCM / PHS depending on the target degree programme.',
    important_links: [{ name: 'UPCATET Official Admission Portal', link: 'https://upcatet.org/', target: '_blank', type: 'external' }],
  },
  {
    name: 'Rajasthan JET Agriculture',
    slug: 'jet-rajasthan',
    full_name: 'Rajasthan Joint Entrance Test (JET / Pre-PG / Ph.D.) for Agriculture & Allied Sciences',
    exam_mode: 'Offline',
    exam_level: 'State (Rajasthan)',
    conducting_body: 'Rajasthan State Agricultural Universities',
    official_website: 'https://www.jetauj2026.com/',
    form_start_date: '2026-03-14T00:00:00.000Z',
    form_closing_date: '2026-04-30T00:00:00.000Z',
    admit_card_date: '2026-05-24T00:00:00.000Z',
    examination_date: '2026-06-02T00:00:00.000Z',
    registration_fee: '₹1,600 (General/OBC/EWS) / ₹1,300 (SC/ST/PwBD)',
    position: 6,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: [
      'vivekananda-global-university',
      'suresh-gyan-vihar-university',
      'jaipur-national-university',
      'jagan-nath-university-jaipur',
      'rnb-global-university',
      'bhupal-nobles-university',
      'janardan-rai-nagar-rajasthan-vidyapeeth',
    ],
    description:
      'Rajasthan JET is conducted for admission to B.Sc. (Hons.) Agriculture, Horticulture, Forestry, Community Science, B.F.Sc., B.Tech. Dairy Technology, and B.Tech. Food Technology across Rajasthan’s five SAUs (SKNAU Jobner, MPUAT Udaipur, SKRAU Bikaner, AU Jodhpur, AU Kota) and participating private agriculture universities in Rajasthan.',
    eligibility:
      '10+2 with Agriculture, Biology, Chemistry, Mathematics, or Physics combinations with at least 50% aggregate marks (45% for SC/ST/OBC-NCL).',
    important_links: [
      { name: 'AU Jodhpur / JET Agriculture Portal', link: 'https://www.jetauj2026.com/', target: '_blank', type: 'external' },
      { name: 'Agriculture University, Jodhpur', link: 'https://www.aujodhpur.ac.in/', target: '_blank', type: 'external' },
    ],
  },
  {
    name: 'MP PAT',
    slug: 'mp-pat',
    full_name: 'Madhya Pradesh Pre-Agriculture Test (MPESB)',
    exam_mode: 'Online',
    exam_level: 'State (Madhya Pradesh)',
    conducting_body: 'Madhya Pradesh Employees Selection Board (MPESB)',
    official_website: 'https://esb.mp.gov.in/',
    form_start_date: '2026-04-25T00:00:00.000Z',
    form_closing_date: '2026-05-09T00:00:00.000Z',
    admit_card_date: '2026-06-01T00:00:00.000Z',
    examination_date: '2026-06-08T00:00:00.000Z',
    registration_fee: '₹500 (Unreserved) / ₹250 (SC/ST/OBC/PwBD of MP)',
    position: 7,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['aks-university', 'itm-university-gwalior', 'rkdf-university-bhopal'],
    description:
      'Conducted by the Madhya Pradesh Employees Selection Board (MPESB), MP PAT is the state-level entrance test for admission to B.Sc. (Hons.) Agriculture, B.Sc. (Hons.) Horticulture, B.Sc. (Hons.) Forestry, and B.Tech. Agricultural Engineering at JNKVV Jabalpur and RVSKVV Gwalior.',
    eligibility: '10+2 pass with Physics, Chemistry and Biology / Mathematics / Agriculture from MPBSE or equivalent recognised board.',
    important_links: [{ name: 'MPESB Official Website', link: 'https://esb.mp.gov.in/', target: '_blank', type: 'external' }],
  },
  {
    name: 'CG PAT',
    slug: 'cg-pat',
    full_name: 'Chhattisgarh Pre-Agriculture Test (CG Vyapam)',
    exam_mode: 'Offline',
    exam_level: 'State (Chhattisgarh)',
    conducting_body: 'Chhattisgarh Professional Examination Board (CG Vyapam)',
    official_website: 'https://vyapam.cgstate.gov.in/',
    form_start_date: '2026-03-13T00:00:00.000Z',
    form_closing_date: '2026-04-14T00:00:00.000Z',
    admit_card_date: '2026-06-02T00:00:00.000Z',
    examination_date: '2026-06-09T00:00:00.000Z',
    registration_fee: 'Exempted for Chhattisgarh Domicile Candidates',
    position: 8,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: [],
    description:
      'CG PAT is conducted by CGPEB (CG Vyapam) for admission to B.Sc. (Hons.) Agriculture and B.Sc. (Hons.) Horticulture at constituent and affiliated colleges of Indira Gandhi Krishi Vishwavidyalaya (IGKV), Raipur and Mahatma Gandhi Udyaniki Evam Vaniki Vishwavidyalaya (MGUVV), Durg.',
    eligibility: '10+2 with Science (PCB/PCM) or Agriculture group from a recognised board.',
    important_links: [
      { name: 'CG Vyapam Official Portal', link: 'https://vyapam.cgstate.gov.in/', target: '_blank', type: 'external' },
      { name: 'IGKV Raipur Admissions', link: 'https://igkv.ac.in/', target: '_blank', type: 'external' },
    ],
  },
  {
    name: 'MHT-CET (MCAER Agriculture)',
    slug: 'mht-cet-agriculture',
    full_name: 'Maharashtra Common Entrance Test — MCAER State Agriculture & Allied CAP Counselling',
    exam_mode: 'Online',
    exam_level: 'State (Maharashtra)',
    conducting_body: 'State CET Cell Maharashtra & MCAER Pune',
    official_website: 'https://cetcell.mahacet.org/',
    form_start_date: '2026-01-16T00:00:00.000Z',
    form_closing_date: '2026-03-08T00:00:00.000Z',
    admit_card_date: '2026-04-10T00:00:00.000Z',
    examination_date: '2026-04-22T00:00:00.000Z',
    registration_fee: '₹1,000 (Open) / ₹800 (Reserved Categories)',
    position: 9,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['shri-shivaji-agriculture-college'],
    description:
      'Maharashtra State CET Cell conducts MHT-CET (PCB/PCM), whose scores are used by MCAER Pune for Centralized Admission Process (CAP) into B.Sc. (Hons.) Agriculture, Horticulture, Forestry, Community Science, B.F.Sc., B.Tech. Agricultural Engineering, Food Technology, and Biotechnology across MPKV Rahuri, PDKV Akola, VNMKV Parbhani, and DBSKKV Dapoli.',
    eligibility: '10+2 with Physics, Chemistry and Biology/Mathematics with minimum 50% marks (40% for reserved categories in Maharashtra).',
    important_links: [
      { name: 'Maharashtra CET Cell Portal', link: 'https://cetcell.mahacet.org/', target: '_blank', type: 'external' },
      { name: 'MCAER Pune Official Website', link: 'https://www.mcaer.org/', target: '_blank', type: 'external' },
    ],
  },
  {
    name: 'KCET (Farm Science & Practical)',
    slug: 'kcet-agriculture',
    full_name: 'Karnataka Common Entrance Test — Farm Science & Agriculturist Quota Practical Test',
    exam_mode: 'Offline',
    exam_level: 'State (Karnataka)',
    conducting_body: 'Karnataka Examinations Authority (KEA)',
    official_website: 'https://cetonline.karnataka.gov.in/kea/',
    form_start_date: '2026-01-23T00:00:00.000Z',
    form_closing_date: '2026-02-24T00:00:00.000Z',
    admit_card_date: '2026-04-05T00:00:00.000Z',
    examination_date: '2026-04-16T00:00:00.000Z',
    registration_fee: '₹500 (General/OBC) / ₹250 (SC/ST/Cat-1)',
    position: 10,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: [],
    description:
      'Conducted by the Karnataka Examinations Authority (KEA), KCET governs admission to B.Sc. (Hons.) Agriculture, Sericulture, Forestry, Horticulture, Community Science, B.Tech. Agricultural Engineering, Dairy Technology, Food Technology, B.F.Sc., and B.V.Sc. & A.H. across UAS Bangalore, UAS Dharwad, UAS Raichur, KSNUAHS Shivamogga, UHS Bagalkot, and KVAFSU Bidar.',
    eligibility: '2nd PUC / 12th Standard with Physics, Chemistry, Biology and Mathematics (PCBM required for most Farm Science degrees in Karnataka).',
    important_links: [{ name: 'KEA Official Website', link: 'https://cetonline.karnataka.gov.in/kea/', target: '_blank', type: 'external' }],
  },
  {
    name: 'AP & TG EAPCET (Agri & Vet)',
    slug: 'ap-ts-eapcet-agriculture',
    full_name: 'Andhra Pradesh & Telangana EAPCET — Agriculture, Horticulture, Veterinary & Fisheries Stream',
    exam_mode: 'Online',
    exam_level: 'State (AP & Telangana)',
    conducting_body: 'APSCHE & TGCHE (ANGRAU / PJTSAU Counselling)',
    official_website: 'https://angrau.ac.in/',
    form_start_date: '2026-03-01T00:00:00.000Z',
    form_closing_date: '2026-04-15T00:00:00.000Z',
    admit_card_date: '2026-05-05T00:00:00.000Z',
    examination_date: '2026-05-19T00:00:00.000Z',
    registration_fee: '₹600–₹900 (General) / ₹500 (SC/ST)',
    position: 11,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: [
      'sbvr-agricultural-college',
      'n-s-agricultural-college',
      'sri-krishnadevaraya-college-of-agricultural-sciences',
      'sri-kinjarapu-yerran-naidu-college-of-agricultural-sciences',
      'sr-university',
      'malla-reddy-university',
    ],
    description:
      'AP EAPCET and TG EAPCET (BiPC & MPC streams) are the state entrance examinations for admission into ANGRAU Guntur, PJTSAU Hyderabad, Dr. YSRHU, SKLTSHU, SVVU Tirupati, PVNRTVU Hyderabad, and APFU across B.Sc. (Hons.) Agriculture, Horticulture, B.V.Sc. & A.H., B.F.Sc., and B.Tech. Agricultural Engineering & Food Technology.',
    eligibility: 'Intermediate (10+2) pass with BiPC (Biology, Physics, Chemistry) or MPC (Mathematics, Physics, Chemistry) depending on the degree.',
    important_links: [
      { name: 'ANGRAU Official Admissions', link: 'https://angrau.ac.in/', target: '_blank', type: 'external' },
      { name: 'PJTSAU Hyderabad Official Website', link: 'https://www.pjtsau.edu.in/', target: '_blank', type: 'external' },
    ],
  },
  {
    name: 'CAT / CMAT / ICAR-PG (ABM)',
    slug: 'cat-cmat-agribusiness',
    full_name: 'CAT, XAT, CMAT & ICAR AIEEA-PG for MBA Agribusiness Management Admissions',
    exam_mode: 'Online',
    exam_level: 'National (Management PG)',
    conducting_body: 'IIMs / NTA / ICAR',
    official_website: 'https://www.manage.gov.in/',
    form_start_date: '2026-08-01T00:00:00.000Z',
    form_closing_date: '2026-09-20T00:00:00.000Z',
    admit_card_date: '2026-11-05T00:00:00.000Z',
    examination_date: '2026-11-29T00:00:00.000Z',
    registration_fee: '₹2,500 (CAT General) / ₹1,250 (SC/ST/PwBD)',
    position: 12,
    streamSlugs: ['agribusiness-management'],
    courseSlugs: ['mba-agribusiness'],
    universitySlugs: [
      'punjab-agricultural-university',
      'tamil-nadu-agricultural-university',
      'lovely-professional-university',
    ],
    description:
      'Admissions to 2-year full-time campus MBA in Agribusiness Management and PGDM (Agri-Business) at IIM Ahmedabad (FABM), IIM Lucknow (ABM), MANAGE Hyderabad, NIAM Jaipur, IRMA Anand, BHU, PAU Ludhiana, TNAU Coimbatore, GBPUAT Pantnagar, and leading private universities accept CAT, XAT, CMAT, or ICAR AIEEA (PG) scores followed by Group Discussion and Personal Interview.',
    eligibility:
      'Bachelor’s degree in Agriculture, Allied Sciences, or any discipline (depending on the institute) with minimum 50% marks or 6.00/10.00 OGPA.',
    important_links: [
      { name: 'MANAGE Hyderabad Admissions', link: 'https://www.manage.gov.in/', target: '_blank', type: 'external' },
      { name: 'CCS NIAM Jaipur Admissions', link: 'https://ccsniam.gov.in/', target: '_blank', type: 'external' },
    ],
  },
];

function buildExamDetails(exam: (typeof EXAMS_DATA)[number]) {
  const isPgOrPhd = exam.slug.includes('pg') || exam.slug.includes('jrf');
  const isAbm = exam.slug.includes('agribusiness');
  const isState = ['upcatet', 'jet-rajasthan', 'mp-pat', 'cg-pat', 'mht-cet-agriculture', 'kcet-agriculture', 'ap-ts-eapcet-agriculture'].includes(exam.slug);

  const exam_pattern = [
    { label: 'Examination Mode', value: `${exam.exam_mode} (Computer-Based / OMR Test)` },
    {
      label: 'Question Paper Pattern',
      value: isPgOrPhd
        ? '120 Multiple-Choice Questions (MCQs) in the chosen Major Subject Group (Duration: 120 Minutes)'
        : isAbm
          ? 'Quantitative Aptitude, Data Interpretation & Logical Reasoning, Verbal Ability + Group Discussion & Personal Interview'
          : '150–200 Objective MCQs across Physics, Chemistry, and Biology / Mathematics / Agriculture (3 Domain Subjects)',
    },
    {
      label: 'Marking Scheme',
      value: '+4 or +5 marks for every correct response; −1 mark negative marking for incorrect responses (0 for unattempted)',
    },
    {
      label: 'Medium of Examination',
      value: isState
        ? 'English & Regional State Official Language (Hindi / Marathi / Kannada / Telugu)'
        : 'English and Hindi (13 regional languages for CUET-UG)',
    },
    {
      label: 'Seat Quota Covered',
      value: isState
        ? '80%–85% State Domicile Quota Seats across State Agricultural, Horticultural & Veterinary Universities'
        : '20%–30% All-India Quota across 63+ SAUs & 100% Seats at Central / ICAR Deemed Universities',
    },
    {
      label: 'Reservation Policy',
      value: 'SC (15%), ST (7.5%), OBC-NCL (27%), EWS (10%), PwBD (5% Horizontal) & Farmer/Agriculturist Quota (where applicable)',
    },
  ];

  const syllabus_highlights = isPgOrPhd
    ? [
        {
          subject: 'Core Crop & Plant Sciences',
          topics:
            'Principles of Agronomy, Field Crops, Weed & Water Management, Mendelian & Molecular Genetics, Plant Breeding Methods, Seed Technology, Plant Pathology & Agricultural Entomology.',
        },
        {
          subject: 'Soil Science, Horticulture & Allied Modules',
          topics:
            'Soil Chemistry, Soil Fertility & Nutrient Management, Pomology, Olericulture, Floriculture, Post-Harvest Technology, Agricultural Economics, Statistical Methods & Extension Education.',
        },
      ]
    : [
        {
          subject: 'Agriculture & Biology Domain (NCERT / Class 11–12)',
          topics:
            'Agrometeorology, Genetics & Plant Breeding, Biochemistry, Microbiology, Crop Production (Kharif & Rabi), Horticulture, Cell Biology, Plant Physiology, Ecology, Biotechnology & Human/Animal Welfare.',
        },
        {
          subject: 'Chemistry, Physics & Mathematics Domain',
          topics:
            'Organic & Inorganic Chemistry, Chemical Equilibrium, Thermodynamics, Biomolecules, Electrostatics, Current Electricity, Optics, Modern Physics, Calculus, Matrices, Vectors & Probability.',
        },
      ];

  const counselling_steps = [
    {
      title: 'Step 1: Online Registration & Subject Combination Selection',
      detail: `Register on the official ${exam.name} portal before ${exam.form_closing_date.slice(0, 10)}, upload scanned photograph/signature/category certificates, and select the exact subject group required by your target agricultural degree.`,
    },
    {
      title: 'Step 2: Admit Card Download & Entrance Examination',
      detail: `Download the hall ticket starting ${exam.admit_card_date.slice(0, 10)} and appear for the ${exam.exam_mode} examination on ${exam.examination_date.slice(0, 10)}.`,
    },
    {
      title: 'Step 3: Provisional Answer Key, Normalization & Rank Card',
      detail:
        'Verify responses against the official provisional answer key; normalized percentile scores and All-India / State Merit Ranks are published online.',
    },
    {
      title: 'Step 4: Online Choice Filling & Multi-Round Seat Allotment',
      detail:
        'Register on the centralized counselling portal, lock university and degree preferences in order of priority, and complete online document verification and seat acceptance fee payment across Rounds 1–4 and the Mop-Up Round.',
    },
  ];

  const faqs = [
    {
      question: `Which agricultural degrees accept ${exam.name} scores?`,
      answer: `${exam.name} scores are accepted for on-campus admissions into B.Sc. (Hons.) Agriculture, Horticulture, Forestry, B.Tech. Agricultural Engineering, and allied programmes across accredited participating universities.`,
    },
    {
      question: `Can Mathematics (PCM) or Agriculture (PAG) stream students apply for ${exam.name}?`,
      answer:
        'Yes. Candidates from PCB, PCM, PCMB, and Agriculture (PCA/PAG) streams in Class 12 are eligible for B.Sc. (Hons.) Agriculture and Horticulture at most participating universities, while PCM is mandatory for B.Tech. Agricultural Engineering and PCB is mandatory for B.V.Sc. & A.H.',
    },
    {
      question: `How many rounds of counselling are conducted for ${exam.name}?`,
      answer:
        'Typically 3 to 4 main online allotment rounds are conducted, followed by a final Mop-Up / Spot Counselling round for vacant seats.',
    },
  ];

  return { exam_pattern, syllabus_highlights, counselling_steps, faqs };
}

// ---------------------------------------------------------------------------
// Scholarships Dataset (from scholarship.ts FALLBACK_SCHOLARSHIPS + enrichLocalScholarship)
// ---------------------------------------------------------------------------
const SCHOLARSHIPS_DATA = [
  {
    name: 'ICAR National Talent Scholarship (NTS-UG)',
    full_name: 'Indian Council of Agricultural Research — National Talent Scholarship for Undergraduate Students (₹3,000/month)',
    slug: 'icar-national-talent-scholarship-ug',
    city: 'New Delhi',
    state: 'All India',
    country: 'India',
    establish: '1929-07-16',
    rating: 5,
    show_apply_button: true,
    apply_button_text: 'Check Eligibility',
    view_button_text: 'View Scheme Details',
    address: 'Krishi Anusandhan Bhavan-II, Pusa, New Delhi',
    pincode: '110012',
    heading: 'ICAR National Talent Scholarship (NTS-UG) — ₹3,000/Month Stipend, Eligibility & Rules',
    provider: 'Indian Council of Agricultural Research (ICAR), New Delhi',
    benefit_amount: '₹3,000 per month (₹36,000 per academic year) for all 4 years of the degree',
    official_portal: 'https://icaradmission.in/',
    summary:
      'The ICAR National Talent Scholarship (NTS-UG) is awarded by the Indian Council of Agricultural Research to undergraduate students who secure admission through CUET (ICAR-UG) and ICAR online counselling into an ICAR-accredited Agricultural University located outside their domicile state.',
    eligibility_notes: [
      'Must be admitted through CUET (ICAR-UG) central counselling against the All-India Quota.',
      'The allotted State/Central/Deemed Agricultural University must be located outside the candidate’s state of domicile.',
      'Continuation each semester requires maintaining at least 7.00/10.00 OGPA (or equivalent) with good conduct and full-time attendance.',
      'Covers B.Sc. (Hons.) Agriculture, Horticulture, Forestry, Community Science, Sericulture, B.F.Sc., B.Tech. Agricultural Engineering, Dairy Technology, and Food Technology.',
    ],
  },
  {
    name: 'ICAR PG Scholarship & NTS (PG)',
    full_name: 'ICAR Junior Research Fellowship / Post-Graduate Scholarship (₹12,640/month) & NTS-PG (₹5,000/month)',
    slug: 'icar-pg-scholarship-nts-pg',
    city: 'New Delhi',
    state: 'All India',
    country: 'India',
    establish: '1929-07-16',
    rating: 5,
    show_apply_button: true,
    apply_button_text: 'Get PG Guidance',
    view_button_text: 'View Scheme Details',
    address: 'Krishi Anusandhan Bhavan-II, Pusa, New Delhi',
    pincode: '110012',
    heading: 'ICAR PG Scholarship (₹12,640/Month) & NTS-PG (₹5,000/Month) — Eligibility & Rank Cutoffs',
    provider: 'Indian Council of Agricultural Research (ICAR), New Delhi',
    benefit_amount: '₹12,640/month + ₹6,000/year contingency (ICAR-PG Scholarship) OR ₹5,000/month (NTS-PG)',
    official_portal: 'https://exams.nta.ac.in/ICAR/',
    summary:
      'Top rank holders in the ICAR AIEEA (PG) entrance examination admitted to Master’s degree programmes (M.Sc. Agriculture, Horticulture, M.Tech. Agricultural Engineering, M.V.Sc., M.F.Sc.) receive the prestigious ICAR Post-Graduate Scholarship (₹12,640/month plus ₹6,000/year contingency grant). Other candidates admitted to an out-of-state agricultural university through ICAR counselling receive NTS-PG at ₹5,000/month.',
    eligibility_notes: [
      'Must qualify ICAR AIEEA (PG) conducted by NTA and take admission through ICAR central counselling.',
      'ICAR-PG Scholarship is awarded strictly on merit rank in each major subject group, subject to moving outside the institution of graduation or domicile as per ICAR guidelines.',
      'Requires a 4-year undergraduate degree from an ICAR-accredited college/programme.',
    ],
  },
  {
    name: 'ICAR JRF/SRF Fellowship (Ph.D.)',
    full_name: 'ICAR Senior Research Fellowship (SRF) for Doctoral Programmes in Agricultural & Allied Sciences',
    slug: 'icar-jrf-srf-fellowship',
    city: 'New Delhi',
    state: 'All India',
    country: 'India',
    establish: '1929-07-16',
    rating: 5,
    show_apply_button: true,
    apply_button_text: 'Enquire Now',
    view_button_text: 'View Scheme Details',
    address: 'Krishi Anusandhan Bhavan-II, Pusa, New Delhi',
    pincode: '110012',
    heading: 'ICAR JRF/SRF Doctoral Fellowship — ₹31,000 to ₹35,000/Month Stipend & Contingency',
    provider: 'Indian Council of Agricultural Research (ICAR), New Delhi',
    benefit_amount: '₹31,000/month (1st & 2nd Year) and ₹35,000/month (3rd Year) + ₹10,000/year contingency',
    official_portal: 'https://icaradmission.in/',
    summary:
      'Awarded through the ICAR AICE-JRF/SRF (Ph.D.) competitive examination to doctoral scholars pursuing Ph.D. research across 72+ agricultural, veterinary, engineering, and fisheries disciplines at ICAR Deemed Universities (IARI, IVRI, NDRI, CIFE) and State Agricultural Universities.',
    eligibility_notes: [
      'Master’s degree under the 10+2+4+2 pattern from an ICAR-aligned institution.',
      'Selection is based on subject-wise merit in ICAR AICE-JRF/SRF (Ph.D.) counselling.',
    ],
  },
  {
    name: 'State Mandi Board & Kisan Welfare Scholarships',
    full_name: 'Krishi Upaj Mandi Samiti / State Agricultural Marketing Board Scholarships for Farmer Wards',
    slug: 'state-mandi-board-agriculture-scholarship',
    city: 'Multiple States',
    state: 'All India',
    country: 'India',
    establish: '1995-01-01',
    rating: 5,
    show_apply_button: true,
    apply_button_text: 'Check State Rules',
    view_button_text: 'View Scheme Details',
    address: 'State Agricultural Universities & State Mandi Boards',
    pincode: null,
    heading: 'State Krishi Upaj Mandi Board Scholarships (UP, Rajasthan, Punjab, Haryana & MP)',
    provider: 'State Agricultural Marketing Boards (UP, Rajasthan, Punjab, Haryana, MP)',
    benefit_amount: '₹2,000 to ₹4,000 per month + tuition reimbursement (varies by state Mandi Board)',
    official_portal: 'https://scholarships.gov.in/',
    summary:
      'State Agricultural Marketing Boards (such as UP Mandi Parishad, Rajasthan Krishi Upaj Mandi Samiti, girls’ incentive schemes in Rajasthan for Agriculture stream, and Punjab/Haryana Kisan scholarships) fund undergraduate and postgraduate students from farming families studying at State Agricultural Universities.',
    eligibility_notes: [
      'UP Mandi Parishad Scholarship: ₹3,000/month for meritorious B.Sc./M.Sc. Agriculture students at UP State Agricultural Universities.',
      'Rajasthan Agriculture Girls Incentive Scheme: ₹15,000/year (10+2), ₹25,000/year (UG B.Sc. Agriculture), and ₹40,000/year (PG/Ph.D. Agriculture) for female domicile students of Rajasthan.',
      'Requires domicile certificate, farmer landholding/income proof (where applicable), and verified admission at a recognised college.',
    ],
  },
  {
    name: 'NSP Central Sector & Post-Matric Scholarships',
    full_name: 'National Scholarship Portal (NSP) Central Sector Scheme & State Post-Matric Tuition Fee Reimbursement',
    slug: 'nsp-central-sector-post-matric-agriculture',
    city: 'New Delhi',
    state: 'All India',
    country: 'India',
    establish: '2015-01-01',
    rating: 5,
    show_apply_button: true,
    apply_button_text: 'Get Scholarship Help',
    view_button_text: 'View Scheme Details',
    address: 'National Scholarship Portal, Government of India',
    pincode: '110001',
    heading: 'NSP Central Sector & State Post-Matric Scholarships for Agriculture Degrees',
    provider: 'Ministry of Education & State Social Welfare Departments (via NSP)',
    benefit_amount: '₹12,000–₹20,000/year (CSSS) OR up to 100% compulsory tuition fee reimbursement (Post-Matric)',
    official_portal: 'https://scholarships.gov.in/',
    summary:
      'Students enrolled in full-time on-campus B.Sc. (Hons.) Agriculture, B.Tech. Agricultural Engineering, B.V.Sc., and M.Sc. programmes at recognised SAUs and private universities are eligible for Central Sector Scholarships (top 20th percentile in Class 12) and State Post-Matric SC/ST/OBC/EWS/Minority tuition fee reimbursement.',
    eligibility_notes: [
      'Annual family income below ₹4.5 Lakh (for Central Sector Scheme) or ₹2.5 Lakh (for most Post-Matric schemes).',
      'Institution and course must be AISHE-registered and verified on the National Scholarship Portal or respective State Scholarship Portal (UP Scholarship, MP Taas, MahaDBT, SSP Karnataka, Jnanabhumi, e-Kalyan).',
    ],
  },
  {
    name: 'Private University CUET / Entrance Merit Fee Waivers',
    full_name: 'Tuition Fee Waivers at Private Agricultural Universities Based on CUET-ICAR, Class 12 & Entrance Tests',
    slug: 'private-university-icar-cuet-merit-scholarship',
    city: 'Multiple Campuses',
    state: 'All India',
    country: 'India',
    establish: '2020-01-01',
    rating: 5,
    show_apply_button: true,
    apply_button_text: 'Compare Fee Waivers',
    view_button_text: 'View Scheme Details',
    address: 'Participating ICAR-Accredited & UGC-Recognised Private Universities',
    pincode: null,
    heading: 'Private Agriculture University Merit Scholarships (CUET, LPUNEST, CUCET, Class 12 & Defence)',
    provider: 'Participating ICAR-Accredited & UGC-Recognised Private Universities',
    benefit_amount: '15% to 100% waiver on semester tuition fee (subject to renewal CGPA rules)',
    official_portal: null,
    summary:
      'Leading private agricultural universities (including Lovely Professional University, Chandigarh University, Centurion University, Guru Kashi University, SGT University, Shoolini University, GLA University, and Suresh Gyan Vihar University) offer structured semester tuition fee waivers based on CUET (UG) percentile, university scholarship tests (LPUNEST / CUCET), Class 12 board aggregate, sports achievements, and defence/farmer family categories.',
    eligibility_notes: [
      'Check whether the scholarship applies only to Semester 1 or all 8 semesters, and confirm the minimum CGPA (typically 7.5–8.0) required each year to retain the waiver.',
      'Waivers normally apply to base tuition fees only; hostel, mess, examination, and laboratory charges remain payable separately.',
    ],
  },
];

function buildScholarshipDetails(scheme: (typeof SCHOLARSHIPS_DATA)[number]) {
  const isIcar = scheme.slug.startsWith('icar-');
  const application_steps = isIcar
    ? [
        {
          title: 'Step 1: Qualify National ICAR Entrance & Central Counselling',
          detail:
            'Appear for CUET (ICAR-UG), ICAR AIEEA (PG), or ICAR AICE-JRF/SRF (Ph.D.) conducted by NTA and secure an allotment letter through the centralized ICAR online counselling portal.',
        },
        {
          title: 'Step 2: Physical Reporting & Domicile / Degree Verification',
          detail:
            'Report to the allotted State, Central, or ICAR Deemed Agricultural University, verify original academic transcripts and domicile certificates, and register for Semester I courses.',
        },
        {
          title: 'Step 3: University Dean Forwarding on ICAR Education Portal',
          detail:
            'The Dean of the Constituent College / Registrar forwards the verified joining report, surety bond (where applicable), and Aadhaar-seeded bank account details to the ICAR Education Division.',
        },
        {
          title: 'Step 4: Quarterly DBT Stipend & Semester OGPA Renewal',
          detail:
            'Stipends and contingency grants are released via Direct Benefit Transfer (DBT) subject to maintaining the required minimum OGPA (7.00/10.00 for UG/PG; 7.50/10.00 for Ph.D.) and full-time attendance.',
        },
      ]
    : [
        {
          title: 'Step 1: Confirm Admission at an Accredited Agricultural College',
          detail:
            'Complete enrollment in an on-campus B.Sc. (Hons.) Agriculture, Horticulture, B.Tech. Agricultural Engineering, or M.Sc. Agriculture programme and obtain the official Bonafide Certificate and Fee Receipt.',
        },
        {
          title: 'Step 2: Online Registration on Official Scholarship Portal',
          detail:
            'Register on the National Scholarship Portal (NSP), State Krishi Upaj Mandi Samiti portal, or university scholarship cell portal using your Aadhaar-linked mobile number and APAAR/ABC ID.',
        },
        {
          title: 'Step 3: Upload Income, Domicile & Landholding / Entrance Proofs',
          detail:
            'Upload digitally signed Revenue Department Income Certificate, Domicile Certificate, Caste/EWS Certificate (if applicable), Farmer Landholding / Kisan Bahi proof, and previous academic mark sheets.',
        },
        {
          title: 'Step 4: Institute Nodal Officer Verification & Disbursement',
          detail:
            'Submit a printed copy of the application at the college scholarship section for Level-1 Institute Nodal Officer verification, followed by District/Board verification and PFMS DBT credit.',
        },
      ];

  const documents_required = [
    'ICAR / State CET / University Counselling Seat Allotment Letter & Admission Fee Receipt',
    'Class 10 & Class 12 Mark Sheets (plus 4-Year UG Transcripts & PDC for PG/Ph.D. Fellowships)',
    'State Domicile / Permanent Residence Certificate issued by Competent Revenue Authority',
    'Valid Category Certificate (SC / ST / OBC-NCL / EWS / PwBD) or Farmer Landholding / Kisan Card (for Mandi Board schemes)',
    'Family Annual Income Certificate (for NSP Central Sector & Post-Matric Tuition Reimbursement)',
    'Aadhaar Card & NPCI-Seeded Student Bank Passbook in a Scheduled Commercial Bank',
    'Bonafide Student Certificate & Semester-wise OGPA Continuation Certificate signed by the College Dean',
  ];

  const faqs = [
    {
      question: `Can a student combine ${scheme.name} with another government fellowship?`,
      answer:
        'No. Under ICAR and Ministry of Education norms, a student cannot draw two central/state government stipends simultaneously. However, institutional tuition fee waivers offered by a university based on entrance rank may be combined if permitted by the sponsoring authority.',
    },
    {
      question: 'What happens if my semester OGPA drops below the required threshold?',
      answer:
        'For ICAR NTS and PG/SRF fellowships, if a student’s OGPA falls below the minimum prescribed grade point in any semester or the student is placed on academic/conduct probation, the scholarship is suspended for that semester and restored only upon regaining the required OGPA.',
    },
    {
      question: 'Is ICAR accreditation mandatory to claim this scholarship?',
      answer:
        'For all ICAR fellowships (NTS-UG, NTS-PG, ICAR-PG Scholarship, and ICAR JRF/SRF), admission must be in an ICAR-accredited university/programme through ICAR central counselling. For NSP and State Post-Matric schemes, AISHE registration and state statutory recognition are mandatory.',
    },
  ];

  return { application_steps, documents_required, faqs };
}

// ---------------------------------------------------------------------------
// Q&A Dataset (from qna.ts LOCAL_QUESTIONS, rebranded to Agrishodh)
// ---------------------------------------------------------------------------
const QNA_DATA = [
  {
    title: 'How do I verify whether a private university’s B.Sc. (Hons.) Agriculture programme has valid ICAR accreditation?',
    slug: 'how-to-verify-icar-accreditation-for-private-university-bsc-agriculture',
    body: 'Several private and deemed universities advertise "ICAR Approved" on admission banners. Before paying my first-semester fee, how do I verify that the exact college/school unit and my 2026–27 intake batch are covered under ICAR NAEAB accreditation, and why does this matter for ICAR AIEEA-PG (JRF) later?',
    author_name: 'Aarav Sharma (Jaipur)',
    views: 1420,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['lovely-professional-university', 'centurion-university-of-technology-and-management'],
    answers: [
      {
        author_name: 'Dr. R. K. Deshmukh · Agrishodh Senior Academic Advisor',
        is_expert: true,
        is_accepted: true,
        body: 'To verify ICAR accreditation properly, never rely on a general university banner. The National Agricultural Education Accreditation Board (NAEAB) under ICAR publishes separate official workbooks—List II for private agricultural colleges affiliated to SAUs and private/deemed universities, and List III for constituent/affiliated colleges of public general universities.\n\nCheck three specific columns in the official register (also reproduced on every Agrishodh university profile under the "ICAR accreditation: programme, unit and validity" section):\n1. Listed Academic Unit: Accreditation applies only to the specific Faculty or School named (for example, School of Agriculture at Lovely Professional University or M.S. Swaminathan School of Agriculture at Centurion University), not to sister campuses in other cities.\n2. Programme as Printed: Confirm that "B.Sc. (Hons.) Agriculture" is explicitly listed; accreditation for B.Sc. Agriculture does not automatically cover M.Sc. or B.Tech. programmes unless those are listed too.\n3. Validity Window: Check the recorded 5-year start and end dates.\n\nWhy it matters: Many State Agricultural Universities (SAUs) and the central ICAR AIEEA-PG counselling brochure require candidates to have graduated from an ICAR-accredited college/programme to be eligible for M.Sc. Agriculture admission and Postgraduate Scholarships.',
      },
      {
        author_name: 'Prashant Verma · M.Sc. Agronomy Scholar',
        is_expert: false,
        is_accepted: false,
        body: 'Also save a PDF copy of the ICAR NAEAB list from the academic year you took admission. During our PG counselling document verification, students from private universities were asked to show proof that their college held valid accreditation during their batch.',
      },
    ],
  },
  {
    title: 'Should a PCMB student choose B.Sc. (Hons.) Agriculture or B.Tech. Agricultural Engineering?',
    slug: 'pcmb-student-bsc-agriculture-vs-btech-agricultural-engineering',
    body: 'I passed Class 12 with Physics, Chemistry, Mathematics, and Biology (86% aggregate). I am eligible for both B.Sc. (Hons.) Agriculture and B.Tech. Agricultural Engineering. How do the 4-year curriculum, practical field work, and government/corporate career opportunities compare between the two?',
    author_name: 'Sneha Nair (Coimbatore)',
    views: 1185,
    streamSlugs: ['agricultural-engineering', 'agriculture'],
    courseSlugs: ['bsc-agriculture', 'btech-agricultural-engineering'],
    universitySlugs: ['tamil-nadu-agricultural-university', 'karunya-institute-of-technology-and-sciences'],
    answers: [
      {
        author_name: 'Prof. S. Sundaram · Agricultural Engineering Mentor',
        is_expert: true,
        is_accepted: true,
        body: 'Because you have PCMB, both doors are open—so your decision should rest on whether you prefer biological crop systems or quantitative engineering design:\n\n1. Curriculum Difference:\n• B.Sc. (Hons.) Agriculture focuses on Agronomy, Soil Science, Plant Breeding & Genetics, Entomology, Plant Pathology, Horticulture, Extension, and Economics, culminating in Year 4 RAWE (village attachment) and ELP enterprise units.\n• B.Tech. Agricultural Engineering focuses on Farm Machinery & Power Engineering, Soil & Water Conservation Engineering, Drip/Micro-Irrigation Design, Renewable Bio-energy, Post-Harvest Process & Food Engineering, CAD, and Machine Testing.\n\n2. Career & Exam Pathways:\n• B.Sc. (Hons.) Agriculture has the widest volume of state-level vacancies (Agriculture Officer, Assistant Director of Agriculture, Block Agriculture Officer) and banking roles (IBPS AFO, NABARD Grade A).\n• B.Tech. Agricultural Engineering has dedicated Assistant Engineer (Agricultural Engineering) posts in state departments, strong R&D and testing roles in tractor/mechanisation OEMs (Mahindra, TAFE, John Deere, Kubota), micro-irrigation firms, and direct GATE (AG) progression to IIT Kharagpur or ICAR-CIAE Bhopal.',
      },
    ],
  },
  {
    title: 'Does CUET (ICAR-UG) cover 100% of seats in State Agricultural Universities, or do I also need state exams like UPCATET / Rajasthan JET / MHT-CET?',
    slug: 'cuet-icar-ug-all-india-quota-vs-state-agriculture-entrance-exams',
    body: 'I am preparing for B.Sc. (Hons.) Agriculture admission. If I appear only for NTA CUET (ICAR-UG), how many seats in State Agricultural Universities (SAUs) can I compete for? Should I also apply for my home-state agricultural entrance examination?',
    author_name: 'Rohit Kushwaha (Kanpur)',
    views: 1640,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['punjab-agricultural-university', 'indian-agricultural-research-institute'],
    answers: [
      {
        author_name: 'Agrishodh Admissions Desk',
        is_expert: true,
        is_accepted: true,
        body: 'You should definitely apply for BOTH CUET (ICAR-UG) and your home-state agriculture admission route. Here is why:\n\n1. What CUET (ICAR-UG) covers:\nThrough central ICAR online counselling, CUET (ICAR-UG) fills the 20% All-India Quota (AIQ) seats at State Agricultural Universities (SAUs) and 100% of seats at Central Agricultural Universities (RPCAU Pusa, RLBCAU Jhansi, CAU Imphal) and ICAR Deemed Universities (IARI, NDRI, IVRI, CIFE).\n\n2. What State Exams / State Portals cover:\nThe remaining 80% to 85% of seats in State Agricultural Universities are reserved for state-domicile candidates and are filled through the respective state entrance exam or counselling portal—such as UPCATET in Uttar Pradesh, Rajasthan JET in Rajasthan, AP EAPCET (ANGRAU) in Andhra Pradesh, KCET in Karnataka, MCAER / MHT-CET in Maharashtra, MP PAT in Madhya Pradesh, PAU CET in Punjab, and TNAU Class-12 merit counselling in Tamil Nadu.\n\n3. Private ICAR-Accredited Universities:\nAdditionally, many ICAR-accredited private universities accept CUET (ICAR-UG) scores directly through their own admission portals alongside their institutional entrance tests (such as LPUNEST or SAAT).',
      },
    ],
  },
  {
    title: 'What is the difference between TNAU Single-Window Counselling quota and Management quota in TNAU-affiliated private colleges?',
    slug: 'tnau-counselling-convenor-quota-vs-management-quota-affiliated-colleges',
    body: 'I am looking at TNAU-affiliated private colleges like Adhiparasakthi Agricultural College, Palar Agricultural College, and PGP College of Agricultural Sciences. Do students admitted under the management channel get the same TNAU degree certificate as single-window counselling students, and how do the fees differ?',
    author_name: 'Karthik Meyyappan (Salem)',
    views: 980,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['adhiparasakthi-agricultural-college', 'palar-agricultural-college'],
    answers: [
      {
        author_name: 'Agrishodh South Zone Counselling Advisor',
        is_expert: true,
        is_accepted: true,
        body: 'Yes—both government-counselling (convenor quota) and management-quota students admitted within the TNAU-sanctioned intake study in the same classrooms, follow the identical TNAU semester syllabus and external examination system, and receive their degree from Tamil Nadu Agricultural University (TNAU), Coimbatore.\n\nHowever, there are three important differences you must verify before paying:\n1. Allocation Channel: Convenor seats (typically 65% of sanctioned intake in non-minority affiliated colleges) are allotted strictly through TNAU online single-window rank-list counselling based on Class 12 marks and Tamil Nadu reservation rules. Management seats (typically 35%) are filled under the regulated management consortium/college channel, which still requires TNAU eligibility verification.\n2. Fee Structure: Government-regulated tuition fees for convenor-quota seats are lower than management-quota tuition fees. Furthermore, hostel, mess, uniform, laptop, and study-tour charges are billed separately by each affiliated college.\n3. First-Graduate & State Scholarships: Tamil Nadu First-Graduate tuition concessions and state post-matric fee reimbursements generally apply to seats allotted through government single-window counselling. Always ask for a written, quota-specific fee breakdown before confirming.',
      },
    ],
  },
  {
    title: 'Are B.Sc. (Hons.) Horticulture, B.Sc. Forestry, and B.Tech. Agricultural Engineering graduates eligible for IBPS AFO (Agricultural Field Officer)?',
    slug: 'ibps-afo-eligibility-for-bsc-horticulture-forestry-and-agricultural-engineering',
    body: 'My main career goal is to clear the IBPS SO Agricultural Field Officer (Scale-I) exam for public sector banks. If I join B.Sc. (Hons.) Horticulture, B.Sc. (Hons.) Forestry, or B.Tech. Agricultural Engineering instead of B.Sc. (Hons.) Agriculture, am I officially eligible for IBPS AFO?',
    author_name: 'Divya Patel (Indore)',
    views: 1510,
    streamSlugs: ['horticulture', 'agriculture'],
    courseSlugs: ['bsc-horticulture', 'bsc-agriculture', 'btech-agricultural-engineering'],
    universitySlugs: [],
    answers: [
      {
        author_name: 'Vikramjit Singh · Banking & Agribusiness Mentor',
        is_expert: true,
        is_accepted: true,
        body: 'Yes! According to the official IBPS CRP SPL (Specialist Officers) notification for Agricultural Field Officer (Scale-I), candidates holding a 4-year degree (graduation) in Agriculture, Horticulture, Animal Husbandry, Veterinary Science, Dairy Science, Fishery Science, Agri. Marketing & Cooperation, Co-operation & Banking, Agro-Forestry / Forestry, Agricultural Biotechnology, Food Science / Food Technology, Agriculture Business Management, Sericulture, or Agricultural Engineering are eligible.\n\nKeep two practical tips in mind:\n1. Your degree MUST be a 4-year full-time undergraduate degree (or 5.5-year for B.V.Sc. & A.H.) from a recognized university.\n2. Around 65–70% of the IBPS AFO Mains professional knowledge questions come from general Agronomy, Soil Science, Field Crops, Horticulture, Animal Husbandry, and NABARD/Govt Schemes—so non-Agriculture stream students should study general Agronomy & Soil Science alongside their core degree.',
      },
    ],
  },
  {
    title: 'How do RAWE and ELP work in the 4th year of B.Sc. (Hons.) Agriculture, and what should I check at a private university?',
    slug: 'rawe-and-elp-fourth-year-bsc-agriculture-structure-and-stipend',
    body: 'I read that the 7th and 8th semesters of B.Sc. (Hons.) Agriculture are dedicated to Student READY (RAWE and ELP) carrying 40 credits. How does this actually work on campus and in villages, and how can I tell if a private university executes it seriously?',
    author_name: 'Ananya Mohanty (Bhubaneswar)',
    views: 890,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['siksha-o-anusandhan', 'centurion-university-of-technology-and-management'],
    answers: [
      {
        author_name: 'Dr. R. K. Deshmukh · Agrishodh Senior Academic Advisor',
        is_expert: true,
        is_accepted: true,
        body: 'Under the ICAR Deans’ Committee Student READY (Rural Entrepreneurship Awareness Development Yojana) framework, your entire fourth year (40 credits) is experiential rather than classroom-lecture based:\n\n1. Semester 7 — RAWE & AIA (20 Credits, ~20 Weeks):\n• Village Attachment (8–10 weeks): Students are placed in host villages to conduct participatory rural appraisal (PRA), diagnose real crop pest/disease and soil fertility issues, and conduct method demonstrations for farmers.\n• KVK / Research Station Attachment (3–4 weeks): Working alongside subject-matter specialists at a Krishi Vigyan Kendra.\n• Agro-Industrial Attachment (AIA, 3–4 weeks): Placement with a seed, fertilizer, crop-protection, dairy, or food-processing company.\n\n2. Semester 8 — ELP / Hands-on Training (20 Credits, 2 modules × 10 Credits):\nStudents run commercial production units on campus—such as commercial mushroom spawn & cultivation, organic bio-control agent production, tissue culture, commercial floriculture/protected polyhouse cultivation, apiculture, or seed processing—preparing a complete project bankability report.\n\nWhen evaluating any private university (check the "Infrastructure" and "Campus Life" tabs on Agrishodh), ask which exact ELP enterprise units ran for the most recent graduating batch and which KVKs hosted their RAWE students.',
      },
    ],
  },
  {
    title: 'How does B.V.Sc. & A.H. admission work at Khalsa College of Veterinary and Animal Sciences, Amritsar under GADVASU?',
    slug: 'bvsc-admission-khalsa-college-of-veterinary-and-animal-sciences-gadvasu',
    body: 'I want to pursue the 5.5-year B.V.Sc. & A.H. degree in Punjab. How are seats allotted at Khalsa College of Veterinary and Animal Sciences, Amritsar, is VCI recognition mandatory, and why is the fee structure different from B.Sc. Agriculture?',
    author_name: 'Gurpreet Singh Gill (Ludhiana)',
    views: 845,
    streamSlugs: ['veterinary-science-animal-husbandry'],
    courseSlugs: ['bvsc-animal-husbandry'],
    universitySlugs: ['khalsa-college-of-veterinary-and-animal-sciences'],
    answers: [
      {
        author_name: 'Dr. H. S. Brar · Veterinary Education Advisor',
        is_expert: true,
        is_accepted: true,
        body: 'B.V.Sc. & A.H. (Bachelor of Veterinary Science and Animal Husbandry) is a regulated clinical profession governed by the Veterinary Council of India (VCI) under the Minimum Standards of Veterinary Education (MSVE) Regulations:\n\n1. Duration & Clinical Structure:\nIt is a 5.5-year programme consisting of 4.5 professional academic years plus a mandatory 12-month rotational clinical and livestock farm internship at a Veterinary Clinical Complex (VCC).\n\n2. Admission Route via GADVASU:\nKhalsa College of Veterinary and Animal Sciences (KCVAS), Amritsar is affiliated to Guru Angad Dev Veterinary and Animal Sciences University (GADVASU), Ludhiana. Admissions are conducted through GADVASU’s centralized counselling rounds based on NEET-UG / university prospectus rules.\n\n3. Fee Structure:\nBecause clinical veterinary education requires cadaver anatomy labs, diagnostic pathology equipment, surgery theatres, and a live instructional livestock farm & hospital, annual professional tuition fees at private affiliated veterinary colleges are significantly higher than B.Sc. Agriculture fees. Always check the quota-specific fee schedule on GADVASU’s prospectus before reporting.',
      },
    ],
  },
  {
    title: 'Which entrance exam should I target for MBA in Agribusiness Management, and what is the realistic ROI?',
    slug: 'mba-agribusiness-management-entrance-exams-cat-cmat-icar-pg-roi',
    body: 'I am in the 7th semester of B.Sc. (Hons.) Agriculture. I want to move into corporate agri-input, food processing, or rural banking management rather than research. Should I prepare for CAT/CMAT or ICAR AIEEA-PG, and what are realistic placement packages in MBA Agribusiness?',
    author_name: 'Nikhil Deshpande (Amravati)',
    views: 1120,
    streamSlugs: ['agribusiness-management'],
    courseSlugs: ['mba-agribusiness'],
    universitySlugs: ['punjab-agricultural-university', 'lovely-professional-university'],
    answers: [
      {
        author_name: 'Vikramjit Singh · Banking & Agribusiness Mentor',
        is_expert: true,
        is_accepted: true,
        body: 'Because you have a 4-year B.Sc. (Hons.) Agriculture background, you have a huge advantage in MBA Agribusiness (ABM) admissions because almost every top ABM institute gives academic diversity or domain weightage to farm-science graduates.\n\n1. Entrance Exams by Institute Tier:\n• Tier 1 Autonomous ABM Schools (IIM Ahmedabad FABM, IIM Lucknow ABM, MANAGE Hyderabad, NIAM Jaipur, IRMA Anand, VAMNICOM Pune): Require CAT (and XAT/CMAT for IRMA/NIAM/VAMNICOM).\n• Top SAUs & Central Agricultural Universities (PAU Ludhiana, TNAU Coimbatore, GBPUAT Pantnagar, UAS Bangalore, NAU Navsari): Accept ICAR AIEEA-PG (Social Sciences / ABM group), state PG entrance tests, or CAT/CMAT scores.\n• Multi-Faculty Private & Deemed Universities (LPU, Symbiosis SIIB, Amity, Sri Sri University): Accept CAT/MAT/CMAT or their own university management test + GD/PI.\n\n2. Realistic ROI & Recruiters:\nAt SAUs and ICAR-accredited universities where total 2-year fees range from ₹1.5 Lakh to ₹5 Lakh, median starting packages in agri-input, microfinance/agri-banking, and commodity/retail chains typically range between ₹6.5 LPA and ₹11.5 LPA.',
      },
    ],
  },
  {
    title: 'How do ANGRAU AP EAPCET manual and spot counselling rounds work for Andhra Pradesh private agriculture colleges?',
    slug: 'angrau-ap-eapcet-manual-and-spot-counselling-private-agriculture-colleges',
    body: 'I registered on the ANGRAU UG portal with my AP EAPCET rank, and I saw notices for November 2026 manual counselling and spot counselling. If I get allotted a seat at an affiliated private college like SBVR, N.S. Agricultural College, or Sri Kinjarapu Yerran Naidu College, what documents and fee payment are needed on the spot?',
    author_name: 'Chaitanya Reddy (Guntur)',
    views: 760,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['sbvr-agricultural-college', 'sri-kinjarapu-yerran-naidu-college-of-agricultural-sciences'],
    answers: [
      {
        author_name: 'Agrishodh South Zone Counselling Advisor',
        is_expert: true,
        is_accepted: true,
        body: 'In ANGRAU’s undergraduate admission process, manual and spot counselling rounds are conducted in person at the designated university auditorium in Guntur after online phases conclude.\n\nWhat you must carry in person:\n1. All Original Certificates: SSC (Class 10), Intermediate BiPC/MPC marks memo, Transfer Certificate (TC), Study Certificates from Class 6 to 12, AP EAPCET Rank Card & Hall Ticket, and valid Caste/EWS/Income/Farmer Quota certificates.\n2. Immediate Fee Readiness: Manual and spot counselling require immediate fee payment upon seat allotment to secure the seat.\n3. Verify Convenor vs Payment/Management Rate: Confirm whether the vacant seat being offered is under the Convenor quota or a higher-fee category before signing the allotment slip.',
      },
    ],
  },
  {
    title: 'Between M.Sc. Agronomy and M.Sc. Genetics & Plant Breeding, which specialisation has better research and seed-industry demand?',
    slug: 'msc-agronomy-vs-msc-genetics-and-plant-breeding-career-scope',
    body: 'I am preparing for ICAR AIEEA-PG (Plant Sciences vs Agronomy subject group). How should I choose between M.Sc. Agronomy and M.Sc. Genetics & Plant Breeding (GPB) in terms of ARS/NET teaching posts and private seed company R&D jobs?',
    author_name: 'Meenakshi Rawat (Dehradun)',
    views: 930,
    streamSlugs: ['agriculture'],
    courseSlugs: ['msc-agriculture'],
    universitySlugs: ['indian-agricultural-research-institute', 'shri-guru-ram-rai-university'],
    answers: [
      {
        author_name: 'Dr. R. K. Deshmukh · Agrishodh Senior Academic Advisor',
        is_expert: true,
        is_accepted: true,
        body: 'Both M.Sc. Agronomy and M.Sc. Genetics & Plant Breeding (GPB) are flagship postgraduate specialisations in agricultural sciences, serving different professional niches:\n\n1. M.Sc. Agronomy:\n• Academic & Govt Scope: Every agricultural college, KVK, and research station requires multiple Agronomists. Agronomy typically has the highest number of Assistant Professor / Subject Matter Specialist (SMS) and ASRB NET / ARS vacancies.\n• Industry Role: Product development agronomist, crop advisory lead, precision-farming trial manager, and fertilizer/herbicide technical specialist.\n\n2. M.Sc. Genetics & Plant Breeding (GPB) & Seed Science:\n• Industry R&D Scope: Multinational and domestic hybrid seed companies actively recruit GPB graduates as Assistant Plant Breeders, Molecular Breeding Associates, and Seed Production Officers.\n• Exam Note: For ICAR AIEEA-PG, Agronomy comes under the "Agronomy" major subject code, whereas GPB, Seed Science, and Plant Pathology come under "Plant Sciences".',
      },
    ],
  },
  {
    title: 'Do private universities in Rajasthan charge different B.Sc. Agriculture fees for Rajasthan domicile vs outside-Rajasthan students?',
    slug: 'rajasthan-private-universities-domicile-vs-outside-state-agriculture-fees',
    body: 'While checking Rajasthan universities like RNB Global University, Vivekananda Global University, and Suresh Gyan Vihar University, I noticed separate admission pages or fee rows for Rajasthan and Outside-Rajasthan students. How does this work alongside Rajasthan JET?',
    author_name: 'Harshvardhan Rathore (Jodhpur)',
    views: 685,
    streamSlugs: ['agriculture'],
    courseSlugs: ['bsc-agriculture'],
    universitySlugs: ['rnb-global-university', 'vivekananda-global-university'],
    answers: [
      {
        author_name: 'Agrishodh North-West Counselling Desk',
        is_expert: true,
        is_accepted: true,
        body: 'In Rajasthan, you must check two separate variables—your domicile status and your admission channel:\n\n1. Domicile-Differentiated Fee Schedules:\nSome Rajasthan private universities (for example, RNB Global University in Bikaner) explicitly publish separate fee schedules or admission pages for Rajasthan domicile students and Outside-Rajasthan students. Always make sure the fee quote matches your state of permanent residence.\n\n2. Rajasthan JET Counselling vs University Direct/CUET Channel:\nSeats filled through the state Rajasthan JET coordinator have state-notified eligibility and counselling reporting rules, whereas private universities that also admit students through CUET or university-level tests apply their institutional fee and scholarship policies to those seats. Read our Rajasthan JET route guide on Agrishodh before locking your choices.',
      },
    ],
  },
  {
    title: 'What is the difference between B.Tech. Dairy Technology and B.Tech. Food Technology in terms of PCM eligibility and dairy/FMCG placements?',
    slug: 'btech-dairy-technology-vs-btech-food-technology-eligibility-and-placements',
    body: 'I have PCM in Class 12 and want to work in the food/dairy processing sector (like Amul, Mother Dairy, Nestlé, or ITC). How do B.Tech. Dairy Technology and B.Tech. Food Technology compare in curriculum and campus placements?',
    author_name: 'Siddharth Kulkarni (Pune)',
    views: 810,
    streamSlugs: ['veterinary-science-animal-husbandry', 'agribusiness-management'],
    courseSlugs: [],
    universitySlugs: [],
    answers: [
      {
        author_name: 'Prof. S. Sundaram · Agricultural Engineering Mentor',
        is_expert: true,
        is_accepted: true,
        body: 'Both are 4-year ICAR-aligned engineering/technology degrees that include a dedicated 4th-year In-Plant Training semester, and both primarily require 10+2 with Physics, Chemistry, and Mathematics (PCM/PCMB):\n\n1. B.Tech. Dairy Technology:\n• Curriculum: Deeply specialized around Dairy Engineering, Dairy Chemistry, Dairy Microbiology, Fermented Products Technology, and Dairy Plant Management.\n• Placement Edge: Fewer colleges offer ICAR-accredited B.Tech. Dairy Technology (led by NDRI Karnal, SMC Anand, GADVASU Ludhiana, KVAFSU), giving strong placement rates in cooperative milk federations and dairy processors.\n\n2. B.Tech. Food Technology:\n• Curriculum: Covers broader food sectors—Cereals, Pulses & Oilseeds, Fruit & Vegetable Processing, Bakery, Beverage Technology, Food Packaging, and FSSAI Food Safety/HACCP regulations.\n• Placement Edge: Wider recruiter diversity across FMCG companies, export inspection agencies, and FSSAI Food Safety Officer (FSO) exams.',
      },
    ],
  },
];

// ---------------------------------------------------------------------------
// Mentors, Testimonials, Legal, About, Contact, Social Data
// ---------------------------------------------------------------------------
const DEFAULT_AVAILABILITY = [
  { day_of_week: 'monday', start_time: '10:00:00.000', end_time: '18:00:00.000' },
  { day_of_week: 'tuesday', start_time: '10:00:00.000', end_time: '18:00:00.000' },
  { day_of_week: 'wednesday', start_time: '10:00:00.000', end_time: '18:00:00.000' },
  { day_of_week: 'thursday', start_time: '10:00:00.000', end_time: '18:00:00.000' },
  { day_of_week: 'friday', start_time: '10:00:00.000', end_time: '18:00:00.000' },
  { day_of_week: 'saturday', start_time: '11:00:00.000', end_time: '16:00:00.000' },
];

const MENTORS_DATA = [
  {
    display_name: 'Dr. Rajeshwar Singh',
    slug: 'dr-rajeshwar-singh-agronomy',
    headline: 'Senior Agriculture & ICAR Seat Allocation Advisor · Former SAU Academic Counsellor',
    experience_years: 14,
    languages: 'English, Hindi, Punjabi',
    is_accepting_bookings: true,
    session_minutes: 30,
    streamSlugs: ['agriculture', 'horticulture'],
    courseSlugs: ['bsc-agriculture', 'msc-agriculture', 'bsc-horticulture'],
    bio: 'Dr. Rajeshwar Singh holds a Ph.D. in Agronomy and has spent over 14 years advising undergraduate and postgraduate agriculture aspirants across North and Central India. He specialises in evaluating State Agricultural Universities (PAU Ludhiana, GBPUAT Pantnagar, CCSHAU Hisar, IARI New Delhi) alongside ICAR-accredited private agricultural colleges.\n\nIn a 1-on-1 session, he walks students and parents through ICAR NAEAB accreditation scope (checking whether the specific degree and campus are covered in the latest ICAR public register), instructional farm acreage, RAWE field training quality, and realistic cutoff trends in CUET (ICAR-UG), UPCATET, and Rajasthan JET.',
  },
  {
    display_name: 'Priya Deshmukh',
    slug: 'priya-deshmukh-icar-counselling',
    headline: 'ICAR AIQ & State CET Choice-Filling Specialist (MHT-CET, KCET, AP/TS EAPCET)',
    experience_years: 9,
    languages: 'English, Hindi, Marathi',
    is_accepting_bookings: true,
    session_minutes: 30,
    streamSlugs: ['agriculture', 'horticulture'],
    courseSlugs: ['bsc-agriculture', 'bsc-horticulture'],
    bio: 'Priya Deshmukh has guided more than 2,200 students through centralized ICAR All-India Quota (AIQ) counselling and state agriculture admission portals including MCAER / MHT-CET (Maharashtra), KEA KCET Agriculturist Quota, TNAU single-window counselling, and ANGRAU / PJTSAU EAPCET rounds.\n\nShe helps families compare State Agricultural University constituent colleges against affiliated and private ICAR-accredited campuses, verify land-record practical test bonuses, and calculate total 4-year residential outlay (tuition, hostel, mess, and ICAR National Talent Scholarship offsets).',
  },
  {
    display_name: 'Er. Arjun Verma',
    slug: 'arjun-verma-agri-engineering',
    headline: 'B.Tech. Agricultural Engineering, Food Tech & Precision Farming Career Mentor',
    experience_years: 11,
    languages: 'English, Hindi',
    is_accepting_bookings: true,
    session_minutes: 30,
    streamSlugs: ['agricultural-engineering'],
    courseSlugs: ['btech-agricultural-engineering'],
    bio: 'An alumnus of GBPUAT Pantnagar in Agricultural Engineering, Arjun Verma advises PCM and PCA stream students exploring B.Tech. Agricultural Engineering, Dairy Technology, and Food Technology.\n\nHe focuses on farm machinery testing laboratories, soil and water conservation workshops, GATE (AG) preparation for M.Tech. at IIT Kharagpur / ICAR-CIAE Bhopal, and technical placements across tractor OEMs, micro-irrigation leaders, and precision agri-tech startups.',
  },
  {
    display_name: 'Meera Nair',
    slug: 'meera-nair-agribusiness-vet',
    headline: 'MBA Agribusiness (ABM), ICAR-PG (AIEEA) & Veterinary Admissions Counsellor',
    experience_years: 10,
    languages: 'English, Hindi, Malayalam, Tamil',
    is_accepting_bookings: true,
    session_minutes: 30,
    streamSlugs: ['agribusiness-management', 'veterinary-science-animal-husbandry'],
    courseSlugs: ['mba-agribusiness', 'bvsc-animal-husbandry', 'msc-agriculture'],
    bio: 'Meera Nair specialises in postgraduate agribusiness and allied sciences admissions, including CAT / CMAT / ICAR AIEEA (PG) pathways for MBA in Agribusiness Management (MANAGE Hyderabad, IRMA Anand, NAARM, IIM-A/L FABM, and SAU ABM colleges) as well as VCI 15% All-India Quota counselling for B.V.Sc. & A.H.\n\nShe helps agriculture graduates evaluate ROI, summer commodity-desk internships, agri-input and rural banking recruitment, and ICAR PG / JRF fellowship eligibility.',
  },
];

const TESTIMONIALS_DATA = [
  {
    name: 'Harpreet Kaur Sandhu',
    slug: 'harpreet-kaur-sandhu-pau',
    quote: 'Agrishodh helped me compare PAU Ludhiana’s CET merit cutoffs with ICAR All-India Quota seats and verify every detail of the B.Sc. (Hons.) Agriculture RAWE schedule before locking my preferences.',
    role: 'B.Sc. (Hons.) Agriculture · PAU Ludhiana',
    rating: 5,
    universitySlug: 'punjab-agricultural-university',
    position: 1,
  },
  {
    name: 'Karthikeyan Balasubramanian',
    slug: 'karthikeyan-balasubramanian-tnau',
    quote: 'Having TNAU constituent college admission rules, fee breakdowns, and affiliated college ICAR checks in one structured place saved my family weeks of confusion during single-window counselling.',
    role: 'B.Tech. Agricultural Engineering · TNAU Coimbatore',
    rating: 5,
    universitySlug: 'tamil-nadu-agricultural-university',
    position: 2,
  },
  {
    name: 'Ananya Mishra',
    slug: 'ananya-mishra-iari',
    quote: "Agrishodh's admissions guidance clarified how ICAR AIEEA-PG subject groups work and which fellowships I qualified for. The source-linked guides gave me complete confidence for Pusa Institute counselling.",
    role: 'M.Sc. Agronomy · ICAR-IARI New Delhi',
    rating: 5,
    universitySlug: 'indian-agricultural-research-institute',
    position: 3,
  },
  {
    name: 'Rohanpreet Singh',
    slug: 'rohanpreet-singh-lpu',
    quote: 'Before choosing a private campus, Agrishodh showed me how to read the ICAR NAEAB List II validity dates and compare 250-acre instructional farm facilities objectively.',
    role: 'B.Sc. (Hons.) Agriculture · Lovely Professional University',
    rating: 5,
    universitySlug: 'lovely-professional-university',
    position: 4,
  },
  {
    name: 'Shruti Kulkarni',
    slug: 'shruti-kulkarni-cu',
    quote: 'Comparing B.Sc. Agriculture against Agricultural Engineering side by side made my choice crystal clear. My counsellor answered every question about scholarships and lab practicals patiently.',
    role: 'B.Sc. (Hons.) Agriculture · Chandigarh University',
    rating: 5,
    universitySlug: 'chandigarh-university',
    position: 5,
  },
  {
    name: 'Debashish Mohapatra',
    slug: 'debashish-mohapatra-soa',
    quote: 'From understanding Student READY ELP enterprise modules to verifying Odisha private university fee schedules, Agrishodh gave transparent, source-verified facts without pushy sales calls.',
    role: 'B.Sc. (Hons.) Agriculture · Siksha ‘O’ Anusandhan',
    rating: 5,
    universitySlug: 'siksha-o-anusandhan',
    position: 6,
  },
];

const LEGAL_PAGES_DATA = [
  {
    slug: 'privacy-policy',
    name: 'Privacy Policy',
    effective_date: '2026-10-31',
    description: [
      pBlock(
        'Agrishodh ("we", "our", or "us") operates an independent academic discovery and admission guidance platform focused on on-campus agriculture and allied sciences education in India. This Privacy Policy explains what information we collect when you browse programme guides, university profiles, entrance exam calendars, or submit an admission counselling enquiry.'
      ),
      h2Block('1. Information We Collect'),
      ulBlock([
        'Enquiry & Application Details: Name, mobile number, email address, state/city, preferred agricultural degree programme, and shortlisted universities when you submit our enquiry, callback, or mentor booking forms.',
        'Academic Context (Optional): Qualifying examination stream (PCB / PCM / PCA), CUET (ICAR-UG) or State CET status, and scholarship interest shared during 1-on-1 counselling sessions.',
        'Technical & Usage Data: Standard browser metadata, pages visited, and search queries used to improve site speed, navigation, and editorial accuracy.',
      ]),
      h2Block('2. How We Use Your Information'),
      ulBlock([
        'To connect you with a verified Agrishodh academic mentor or admission counsellor for the agricultural programmes and campuses you requested.',
        'To share published admission schedules, ICAR / State CET counselling alerts, and official brochure links relevant to your shortlisted degrees.',
        'To maintain internal quality assurance and prevent duplicate or automated spam submissions.',
      ]),
      h2Block('3. Data Sharing & University Independence'),
      pBlock(
        'We do not sell or rent your personal contact information to unauthorized third-party telemarketers. Information is shared only with our internal academic advising desk or, at your explicit request, with the official admissions office of the university you choose to apply to.'
      ),
      h2Block('4. Data Retention & Your Rights'),
      pBlock(
        'You may request access to, correction of, or deletion of your enquiry records at any time by contacting our privacy desk at admissions@agrishodh.com or through the Contact Us page. Upon verification, we remove active counselling records within 7 working days.'
      ),
    ],
  },
  {
    slug: 'terms-and-conditions',
    name: 'Terms & Conditions',
    effective_date: '2026-10-31',
    description: [
      pBlock(
        'Welcome to Agrishodh (agrishodh.com). By accessing or using this website, our university comparison tools, programme guides, or 1-on-1 mentor booking services, you agree to be bound by these Terms & Conditions.'
      ),
      h2Block('1. Scope of Platform Services'),
      pBlock(
        'Agrishodh provides structured editorial information, syllabus summaries, accreditation checks, and admission counselling for on-campus agricultural and allied science programmes in India (including B.Sc. (Hons.) Agriculture, B.Tech. Agricultural Engineering, B.Sc. Horticulture, M.Sc. Agronomy, MBA Agribusiness, and related diplomas).'
      ),
      h2Block('2. Official University Authority'),
      ulBlock([
        'Final admission eligibility, seat allotment, reservation quotas, tuition fees, hostel charges, and scholarship disbursements are governed exclusively by the respective State Agricultural University (SAU), Central Agricultural University, ICAR Deemed University, private university, or statutory counselling authority (NTA / ICAR / State CET Cell).',
        'Submitting an enquiry or common application form on Agrishodh initiates an advisory conversation and does not constitute formal seat allotment or fee payment to any university.',
      ]),
      h2Block('3. User Responsibilities'),
      ulBlock([
        'You agree to provide accurate contact and academic details when requesting counselling or booking a mentor slot.',
        'You must verify final fee demand letters, ICAR NAEAB accreditation validity for your specific admission batch, and reporting deadlines directly on the official university website before remitting any admission fee.',
      ]),
      h2Block('4. Intellectual Property'),
      pBlock(
        'All editorial compilations, comparison tables, campus research notes, and layout designs on Agrishodh are protected by applicable copyright laws. University names, emblems, and seals remain the property of their respective institutions and are used strictly for informational identification.'
      ),
    ],
  },
  {
    slug: 'disclaimer',
    name: 'Editorial & Affiliation Disclaimer',
    effective_date: '2026-10-31',
    description: [
      pBlock(
        'Agrishodh is an independent higher-education information and admission guidance portal dedicated to agriculture and allied sciences in India.'
      ),
      h2Block('1. Non-Affiliation Notice'),
      pBlock(
        'Unless explicitly stated in writing, Agrishodh is not an official website of the Indian Council of Agricultural Research (ICAR), the National Testing Agency (NTA), any State Common Entrance Test Cell, or the individual State Agricultural Universities (SAUs), Central Universities, or private institutions profiled on this platform.'
      ),
      h2Block('2. Source-Verified Editorial Policy'),
      ulBlock([
        'Our editorial team compiles programme structures, intake figures, fee ranges, and accreditation statuses from official university prospectuses, public ICAR NAEAB registers, and statutory notifications.',
        'Because agricultural universities and state counselling authorities revise fees, seat matrices, and accreditation renewals periodically, published figures on Agrishodh should be treated as research guidance rather than a legally binding offer.',
      ]),
      h2Block('3. Zero Capitation / Fee Collection Warning'),
      pBlock(
        'Agrishodh does not charge students for 1-on-1 mentor consultations and never collects cash or unofficial capitation fees for seat allotment in any State Agricultural University or ICAR-counselled programme. All statutory tuition fees must always be paid directly through the official university portal or authorised counselling bank challan.'
      ),
    ],
  },
  {
    slug: 'editorial-policy',
    name: 'Editorial Policy & Sources',
    effective_date: '2026-10-31',
    description: [
      pBlock(
        'Our institution profiles help applicants compare agriculture and allied study using identifiable sources. They are an editorial research snapshot, with the limits of that research stated alongside the information.'
      ),
      h2Block('Sources and original writing'),
      pBlock(
        'We prioritise official institution pages, regulator records, prospectuses, fee schedules and counselling notices. Secondary sources can help identify material to investigate. Sources are linked in each profile; a link to a source does not imply an affiliation or endorsement. The byline “Agrishodh Editorial” identifies our structured research and editorial verification process.'
      ),
      h2Block('Keep each claim within its source'),
      pBlock(
        'Programme, campus, quota, category, intake session and fee period matter. A university-wide claim is not automatically an agriculture-programme fact. A minimum eligibility condition is different from a counselling closing rank. ICAR information refers to the recorded academic unit, programme and accreditation term.'
      ),
      h2Block('Unknown information stays unknown'),
      pBlock(
        'We do not fill missing prices, application deadlines, scholarship awards, salary figures or placement percentages with estimates. Applicant checklists explain what to ask; they are labelled separately from verified institutional facilities or services.'
      ),
      h2Block('Review dates and corrections'),
      pBlock(
        'Use the source links and the institution’s official admission channel to confirm changing facts before paying or accepting an offer. You can raise a correction through our Contact Us page or by writing to admissions@agrishodh.com.'
      ),
    ],
  },
];

interface UploadedAsset {
  id: number;
  url: string;
}

const MIME_BY_EXT: Record<string, string> = {
  '.png': 'image/png',
  '.webp': 'image/webp',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.svg': 'image/svg+xml',
};

function classifyInstitution(
  inst: any,
  programDocIdsBySlug: Map<string, string>,
  streamMap: Record<string, string>,
  courseMap: Record<string, string>,
  approvalIcar: string,
  approvalUgc: string,
  examTagMap: Record<string, string>
) {
  const sections: any[] = Array.isArray(inst.sections) ? inst.sections : [];
  const icarSec = sections.find((s) => s.id === 'icar-accreditation' || /icar|accreditation/i.test(s.heading || ''));
  const icarText = [
    icarSec?.heading || '',
    ...(Array.isArray(icarSec?.paragraphs) ? icarSec.paragraphs : []),
    JSON.stringify(icarSec?.table || ''),
  ].join(' ');

  const isNonIcarRajasthan =
    String(inst.eyebrow || '').toLowerCase().includes('rajasthan agriculture university') ||
    /established by an Act of the Rajasthan State Legislature/i.test(icarText);

  const hasIcarAccreditation =
    !isNonIcarRajasthan &&
    !/does not (hold|have).*ICAR|not ICAR[- ]accredited/i.test(icarText) &&
    /\b(ICAR\s+List|NAEAB|audited\s+ICAR\s+register|ICAR\s+lists|Recorded\s+term|validity\s+from)\b/i.test(icarText);

  const approvals = hasIcarAccreditation ? [approvalIcar, approvalUgc] : [approvalUgc];

  const progSec = sections.find((s) => s.id === 'programmes-fees') || sections.find((s) => /programme|degree|course/i.test(s.heading || ''));
  const rawLabels: string[] = [];
  for (const row of progSec?.table?.rows || []) {
    if (Array.isArray(row) && typeof row[0] === 'string' && row[0].trim()) {
      rawLabels.push(row[0].trim());
    }
  }
  for (const row of icarSec?.table?.rows || []) {
    if (Array.isArray(row) && typeof row[1] === 'string' && row[1].trim()) {
      rawLabels.push(row[1].trim());
    }
  }
  if (!rawLabels.length) {
    rawLabels.push([inst.eyebrow, inst.description, inst.summary].filter(Boolean).join(' '));
  }

  const streamIds = new Set<string>();
  const courseIds = new Set<string>();
  const programIds = new Set<string>();
  const examIds = new Set<string>();

  const addProg = (progSlug: string, courseSlug: string, streamKey: string, isPg = false, isVet = false) => {
    const pId = programDocIdsBySlug.get(progSlug);
    if (pId) programIds.add(pId);
    if (courseMap[courseSlug]) courseIds.add(courseMap[courseSlug]);
    if (streamMap[streamKey]) streamIds.add(streamMap[streamKey]);
    if (isVet) {
      if (examTagMap['neet-ug-veterinary']) examIds.add(examTagMap['neet-ug-veterinary']);
    } else if (isPg) {
      if (examTagMap['icar-aieea-pg']) examIds.add(examTagMap['icar-aieea-pg']);
    } else if (examTagMap['icar-cuet-ug']) {
      examIds.add(examTagMap['icar-cuet-ug']);
    }
  };

  const isVeterinaryOnly =
    inst.slug === 'khalsa-college-of-veterinary-and-animal-sciences' ||
    String(inst.eyebrow || '').toLowerCase().includes('veterinary');

  if (isVeterinaryOnly) {
    addProg('bvsc-animal-husbandry', 'bvsc-animal-husbandry', 'veterinary-science-animal-husbandry', false, true);
  } else {
    for (const label of rawLabels) {
      const lower = label.toLowerCase();
      if (/b\.?v\.?sc|veterinary/i.test(lower)) {
        addProg('bvsc-animal-husbandry', 'bvsc-animal-husbandry', 'veterinary-science-animal-husbandry', false, true);
      }
      if (/agricultural engineering/i.test(lower)) {
        addProg('btech-agricultural-engineering', 'btech-agricultural-engineering', 'agricultural-engineering');
      }
      if (/b\.?f\.?sc|fisheries/i.test(lower)) {
        addProg('bfsc-fisheries-science', 'bfsc-fisheries-science', 'fisheries-science');
      }
      if (/mba\s*agribusiness|agribusiness management/i.test(lower)) {
        addProg('mba-agribusiness', 'mba-agribusiness', 'agribusiness-management', true);
      } else if (/b\.?sc.*agribusiness/i.test(lower)) {
        addProg('bsc-agribusiness', 'bsc-agribusiness', 'agribusiness-management');
      }
      if (/b\.?sc.*horticulture/i.test(lower)) {
        addProg('bsc-horticulture', 'bsc-horticulture', 'horticulture');
      }
      if (/diploma.*agriculture/i.test(lower)) {
        addProg('diploma-agriculture', 'diploma-agriculture', 'agriculture');
      }
      if (/m\.?sc/i.test(lower)) {
        if (/agronomy/i.test(lower)) addProg('msc-agronomy', 'msc-agriculture', 'agriculture', true);
        if (/genetics|plant breeding/i.test(lower)) addProg('msc-genetics-plant-breeding', 'msc-agriculture', 'agriculture', true);
        if (/entomology/i.test(lower)) addProg('msc-entomology', 'msc-agriculture', 'agriculture', true);
        if (/plant pathology/i.test(lower)) addProg('msc-plant-pathology', 'msc-agriculture', 'agriculture', true);
        if (/soil science/i.test(lower)) addProg('msc-soil-science', 'msc-agriculture', 'agriculture', true);
        if (/agricultural economics/i.test(lower)) addProg('msc-agricultural-economics', 'msc-agriculture', 'agriculture', true);
        if (/extension/i.test(lower)) addProg('msc-agricultural-extension', 'msc-agriculture', 'agriculture', true);
        if (/fruit science/i.test(lower)) addProg('msc-fruit-science', 'msc-agriculture', 'horticulture', true);
        if (/vegetable science/i.test(lower)) addProg('msc-vegetable-science', 'msc-agriculture', 'horticulture', true);
        if (/floriculture/i.test(lower)) addProg('msc-floriculture-landscaping', 'msc-agriculture', 'horticulture', true);
        if (/horticulture/i.test(lower) && !/fruit|vegetable|floriculture/i.test(lower)) {
          addProg('msc-fruit-science', 'msc-agriculture', 'horticulture', true);
        }
      }
      if (/b\.?sc.*agriculture|bachelor.*agriculture|agriculture education/i.test(lower)) {
        addProg('bsc-agriculture', 'bsc-agriculture', 'agriculture');
      }
    }

    if (!streamIds.size) {
      addProg('bsc-agriculture', 'bsc-agriculture', 'agriculture');
    }
  }

  return {
    approvals: refs(approvals),
    streams: refs([...streamIds]),
    courses: refs([...courseIds]),
    programs: refs([...programIds]),
    exams: refs([...examIds]),
  };
}

// ---------------------------------------------------------------------------
// Main Execution
// ---------------------------------------------------------------------------
async function main() {
  console.log('=== Agrishodh Full CMS Seeder & Rebrander Starting ===');
  const appContext = await compileStrapi();
  const app = await createStrapi(appContext).load();

  const dbName = process.env.DATABASE_NAME || 'agrico';
  const dbConn = await mysql.createConnection({
    host: process.env.DATABASE_HOST || '127.0.0.1',
    port: Number(process.env.DATABASE_PORT || 3306),
    user: process.env.DATABASE_USERNAME || 'agrico',
    password: process.env.DATABASE_PASSWORD || '',
    database: dbName,
  });

  const contactEmail = process.env.AGRISHODH_CONTACT_EMAIL?.trim() || 'admissions@agrishodh.com';
  const contactPhone = process.env.AGRISHODH_CONTACT_PHONE?.trim() || '+91 98765 43210';
  const envWhatsapp = process.env.AGRISHODH_WHATSAPP_NUMBER?.replace(/\D/g, '');

  try {
    // Generic idempotent upsert helper for collection types with `slug`
    const upsertBySlug = async (
      uid: string,
      slug: string,
      data: Record<string, unknown>,
      publish = true
    ): Promise<string> => {
      const docs = app.documents(uid as never);
      const published = publish
        ? await docs.findFirst({ filters: { slug: { $eq: slug } }, status: 'published' } as never)
        : null;
      const existing = published ?? (await docs.findFirst({ filters: { slug: { $eq: slug } } } as never));

      const payload = { ...data, slug };
      if (existing) {
        const updated = await docs.update({
          documentId: existing.documentId,
          data: payload as never,
          ...(publish ? { status: 'published' } : {}),
        } as never);
        return updated?.documentId || existing.documentId;
      }
      const created = await docs.create({
        data: payload as never,
        ...(publish ? { status: 'published' } : {}),
      } as never);
      return created.documentId;
    };

    const upsertTaxonomy = async (uid: string, slug: string, name: string, extra: Record<string, unknown> = {}) =>
      upsertBySlug(uid, slug, { name, ...extra });

    // Upload helper for local frontend assets (idempotent by filename)
    const uploadLocalAsset = async (
      relPathsFromPublic: string | string[],
      fileName: string,
      altText: string
    ): Promise<UploadedAsset | null> => {
      const existing = await app.db.query('plugin::upload.file').findOne({
        where: { name: fileName },
      });
      if (existing) {
        return { id: existing.id as number, url: String(existing.url || '') };
      }

      const candidates = Array.isArray(relPathsFromPublic) ? relPathsFromPublic : [relPathsFromPublic];
      const fullPath = candidates
        .map((rel) => path.join(FRONTEND_DIR, 'public', rel))
        .find((p) => fs.existsSync(p));
      if (!fullPath) {
        console.warn(`[media] Missing local asset (${fileName}): tried ${candidates.join(', ')}`);
        return null;
      }

      const stat = fs.statSync(fullPath);
      const ext = path.extname(fileName).toLowerCase();
      const mime = MIME_BY_EXT[ext] || 'image/jpeg';
      const uploadService = app.plugin('upload').service('upload');
      const [uploaded] = await uploadService.upload({
        data: {
          fileInfo: {
            name: fileName,
            alternativeText: altText,
            caption: altText,
          },
        },
        files: {
          filepath: fullPath,
          originalFilename: fileName,
          originalFileName: fileName,
          mimetype: mime,
          size: stat.size,
        },
      });
      return uploaded?.id ? { id: uploaded.id as number, url: String(uploaded.url || '') } : null;
    };

    // -----------------------------------------------------------------------
    // 0. Ensure Base Taxonomies
    // -----------------------------------------------------------------------
    console.log('[1/8] Ensuring base taxonomies...');
    const levelUG = await upsertTaxonomy('api::level.level', 'undergraduate', 'Undergraduate (UG)');
    const levelPG = await upsertTaxonomy('api::level.level', 'postgraduate', 'Postgraduate (PG)');
    const levelDip = await upsertTaxonomy('api::level.level', 'diploma', 'Diploma');

    const modeRegular = await upsertTaxonomy('api::course-mode.course-mode', 'regular', 'On-Campus (Regular)');
    const modeFullTime = await upsertTaxonomy('api::course-mode.course-mode', 'full-time-campus', 'Full-time, campus-based');

    const typeDegree = await upsertTaxonomy('api::course-type.course-type', 'degree', 'Degree Programme');
    const typeDiploma = await upsertTaxonomy('api::course-type.course-type', 'diploma', 'Diploma Programme');
    const durYears = await upsertTaxonomy('api::duration-type.duration-type', 'years', 'Years');

    const approvalIcar = await upsertTaxonomy('api::approval.approval', 'icar', 'ICAR Accredited');
    const approvalUgc = await upsertTaxonomy('api::approval.approval', 'ugc', 'UGC Recognized');
    const approvalAicte = await upsertTaxonomy('api::approval.approval', 'aicte', 'AICTE Approved');
    const approvalNaac = await upsertTaxonomy('api::approval.approval', 'naac', 'NAAC Accredited');

    const ownSau = await upsertTaxonomy('api::ownership-type.ownership-type', 'state-agricultural-university', 'State Agricultural University (SAU)');
    const ownCentral = await upsertTaxonomy('api::ownership-type.ownership-type', 'central-icar-deemed-university', 'Central / ICAR Deemed University');
    const ownPrivate = await upsertTaxonomy('api::ownership-type.ownership-type', 'private-university', 'Private University / College');

    const streamMap: Record<string, string> = {
      agriculture: await upsertTaxonomy('api::stream.stream', 'agriculture', 'Agriculture'),
      horticulture: await upsertTaxonomy('api::stream.stream', 'horticulture', 'Horticulture'),
      'agricultural-engineering': await upsertTaxonomy('api::stream.stream', 'agricultural-engineering', 'Agricultural Engineering'),
      'fisheries-science': await upsertTaxonomy('api::stream.stream', 'fisheries-science', 'Fisheries Science'),
      'veterinary-science-animal-husbandry': await upsertTaxonomy(
        'api::stream.stream',
        'veterinary-science-animal-husbandry',
        'Veterinary Science & Animal Husbandry'
      ),
      'agribusiness-management': await upsertTaxonomy('api::stream.stream', 'agribusiness-management', 'Agribusiness Management'),
    };

    const courseMap: Record<string, string> = {
      'bsc-agriculture': await upsertTaxonomy('api::course.course', 'bsc-agriculture', 'B.Sc. (Hons.) Agriculture', {
        full_name: 'Bachelor of Science (Honours) in Agriculture',
        stream: ref(streamMap.agriculture),
        level: ref(levelUG),
      }),
      'bsc-horticulture': await upsertTaxonomy('api::course.course', 'bsc-horticulture', 'B.Sc. (Hons.) Horticulture', {
        full_name: 'Bachelor of Science (Honours) in Horticulture',
        stream: ref(streamMap.horticulture),
        level: ref(levelUG),
      }),
      'btech-agricultural-engineering': await upsertTaxonomy(
        'api::course.course',
        'btech-agricultural-engineering',
        'B.Tech. Agricultural Engineering',
        {
          full_name: 'Bachelor of Technology in Agricultural Engineering',
          stream: ref(streamMap['agricultural-engineering']),
          level: ref(levelUG),
        }
      ),
      'bfsc-fisheries-science': await upsertTaxonomy(
        'api::course.course',
        'bfsc-fisheries-science',
        'Bachelor of Fisheries Science (B.F.Sc.)',
        {
          full_name: 'Bachelor of Fisheries Science (B.F.Sc.)',
          stream: ref(streamMap['fisheries-science']),
          level: ref(levelUG),
        }
      ),
      'bvsc-animal-husbandry': await upsertTaxonomy('api::course.course', 'bvsc-animal-husbandry', 'B.V.Sc. & A.H.', {
        full_name: 'Bachelor of Veterinary Science and Animal Husbandry',
        stream: ref(streamMap['veterinary-science-animal-husbandry']),
        level: ref(levelUG),
      }),
      'bsc-agribusiness': await upsertTaxonomy(
        'api::course.course',
        'bsc-agribusiness',
        'B.Sc. (Hons.) Agribusiness Management',
        {
          full_name: 'Bachelor of Science (Honours) in Agribusiness Management',
          stream: ref(streamMap['agribusiness-management']),
          level: ref(levelUG),
        }
      ),
      'msc-agriculture': await upsertTaxonomy('api::course.course', 'msc-agriculture', 'M.Sc. Agriculture', {
        full_name: 'Master of Science in Agriculture',
        stream: ref(streamMap.agriculture),
        level: ref(levelPG),
      }),
      'mba-agribusiness': await upsertTaxonomy('api::course.course', 'mba-agribusiness', 'MBA Agribusiness Management', {
        full_name: 'Master of Business Administration in Agribusiness Management',
        stream: ref(streamMap['agribusiness-management']),
        level: ref(levelPG),
      }),
      'diploma-agriculture': await upsertTaxonomy('api::course.course', 'diploma-agriculture', 'Diploma in Agriculture', {
        full_name: 'Diploma in Agriculture',
        stream: ref(streamMap.agriculture),
        level: ref(levelDip),
      }),
    };

    const examTagMap: Record<string, string> = {
      'icar-cuet-ug': await upsertTaxonomy('api::exam.exam', 'icar-cuet-ug', 'CUET (ICAR-UG)'),
      'icar-aieea-pg': await upsertTaxonomy('api::exam.exam', 'icar-aieea-pg', 'ICAR AIEEA (PG)'),
      'icar-aice-jrf-srf': await upsertTaxonomy('api::exam.exam', 'icar-aice-jrf-srf', 'ICAR AICE-JRF/SRF'),
      'neet-ug-veterinary': await upsertTaxonomy('api::exam.exam', 'neet-ug-veterinary', 'NEET-UG (VCI B.V.Sc. Quota)'),
    };

    // Upload branding, workshop & hero/campus banner assets up front
    const logoAsset = await uploadLocalAsset('branding/agrishodh-logo.png', 'agrishodh-logo.png', 'Agrishodh logo');
    const logoInverseAsset = await uploadLocalAsset(
      'branding/agrishodh-logo-inverse.svg',
      'agrishodh-logo-inverse.svg',
      'Agrishodh inverse logo'
    );
    const markAsset = await uploadLocalAsset('branding/agrishodh-mark.png', 'agrishodh-mark.png', 'Agrishodh brand mark');
    const socialAsset = await uploadLocalAsset(
      'branding/agrishodh-social.png',
      'agrishodh-social.png',
      'Agrishodh social share image'
    );
    const workshopAsset = await uploadLocalAsset(
      ['images/agrishodh/agritech-workshop.png', 'images/agrico/agritech-workshop.png'],
      'agrishodh-agritech-workshop.png',
      'Students and an instructor examining a teaching drone in a university engineering workshop'
    );

    const slideConfigs = [
      {
        files: ['images/agrishodh/hero-campus.png', 'images/agrico/hero-campus.png'],
        fileName: 'agrishodh-hero-campus.png',
        eyebrow: 'India’s agriculture education platform',
        tag: 'Degree Explorer',
        heading: 'Field Labs & Research Farms Across 77 SAUs',
        description: 'Verify ICAR accreditation, farm infrastructure, and lab facilities before applying.',
        image_alt: 'University students learning together with a teaching drone and a laptop in an agriculture engineering studio',
        link: '#programmes',
        cta_label: 'Degree Explorer',
        programSlug: 'bsc-agriculture',
      },
      {
        files: ['images/agrishodh/banners/banner-2.jpg', 'images/agrico/banners/banner-2.jpg'],
        fileName: 'agrishodh-banner-plant-science.jpg',
        eyebrow: 'Plant science & crop innovation',
        tag: 'Plant Science',
        heading: 'Innovate with nature.\nLead crop discoveries.',
        description: 'Connect classroom biology with experimental nurseries, tissue labs and research plots.',
        image_alt: 'Indian university botany student and professor studying healthy green crop seedlings in a modern research greenhouse',
        link: '#programmes',
        cta_label: 'Plant Science',
        programSlug: 'bsc-horticulture',
      },
      {
        files: ['images/agrishodh/banners/banner-3.jpg', 'images/agrico/banners/banner-3.jpg'],
        fileName: 'agrishodh-banner-field-engineering.jpg',
        eyebrow: 'Precision farming & smart systems',
        tag: 'Field Engineering',
        heading: 'Learn modern agritech.\nDrive farm automation.',
        description: 'Hands-on training in drone sensors, GIS mapping, precision machinery and smart irrigation.',
        image_alt: 'Indian agriculture students in an experimental university field with a modern smart tractor and irrigation equipment',
        link: '#programmes',
        cta_label: 'Field Engineering',
        programSlug: 'btech-agricultural-engineering',
      },
      {
        files: ['images/agrishodh/banners/banner-4.jpg', 'images/agrico/banners/banner-4.jpg'],
        fileName: 'agrishodh-banner-campus-life.jpg',
        eyebrow: 'Verified institutions across India',
        tag: 'Campus Life',
        heading: 'Find the right campus.\nShape your future.',
        description: 'Compare universities, campus life, ICAR recognition and admission details side by side.',
        image_alt: 'Scenic view of a premier Indian agricultural university campus with lush green lawns and modern academic buildings',
        link: '#universities',
        cta_label: 'Campus Life',
        programSlug: 'mba-agribusiness',
      },
    ];

    const slideAssetByFileName = new Map<string, UploadedAsset>();
    for (const s of slideConfigs) {
      const asset = await uploadLocalAsset(s.files, s.fileName, s.image_alt);
      if (asset) slideAssetByFileName.set(s.fileName, asset);
    }

    // -----------------------------------------------------------------------
    // 1. Site Setting (api::site-setting.site-setting)
    // -----------------------------------------------------------------------
    console.log('[2/8] Updating site-setting...');
    const siteSettingDocs = app.documents('api::site-setting.site-setting');
    const existingSite = await siteSettingDocs.findFirst();
    const preservedWhatsapp =
      envWhatsapp && /^[0-9]{10,15}$/.test(envWhatsapp)
        ? envWhatsapp
        : existingSite?.whatsapp_number && /^[0-9]{10,15}$/.test(String(existingSite.whatsapp_number))
          ? String(existingSite.whatsapp_number)
          : '919876543210';

    const siteSettingPayload = {
      brand_name: 'Agrishodh',
      brand_tagline: 'Agriculture Education & Admissions',
      copyright_text: 'All rights reserved.',
      search_placeholder: 'Search programmes, universities…',
      header_cta_label: 'Talk to a counsellor',
      header_sign_in_label: 'Sign in',
      default_enquiry_program_label: 'Agriculture & AgriTech Degree Guidance',
      enquiry_modal_trust_badges: ['ICAR-Aligned Info', 'Fee & Scholarship Check', 'Zero Spam Promise'],
      counselling_desk_name: 'Agrishodh Admission Desk',
      counselling_modal_title: 'Plan Your Agriculture Degree & Campus',
      counselling_modal_subtitle:
        'Compare ICAR-aligned universities, fee structures, scholarships and eligibility with a personal counsellor.',
      whatsapp_number: preservedWhatsapp,
      contact_email: contactEmail,
      contact_phone: contactPhone,
      footer_tagline: 'Explore verified agriculture programmes, fee structures and admission notices across India.',
      office_address: 'New Delhi, India',
      office_hours: 'Mon–Sat, 9:30 AM – 6:30 PM IST',
      ...(logoAsset ? { logo: logoAsset.id } : {}),
      ...(logoInverseAsset ? { logo_inverse: logoInverseAsset.id } : {}),
      ...(markAsset ? { brand_mark: markAsset.id } : {}),
      ...(socialAsset ? { social_share_image: socialAsset.id } : {}),
      ...(workshopAsset ? { default_programme_hero_image: workshopAsset.id } : {}),
      header_nav: [
        {
          label: 'Programmes',
          href: '/#programmes',
          items: [
            { label: 'B.Sc. Agriculture', href: '/bsc-agriculture' },
            { label: 'Agricultural Engineering', href: '/btech-agricultural-engineering' },
            { label: 'Horticulture & Agribusiness', href: '/bsc-horticulture' },
            { label: 'All programmes', href: '/programs' },
          ],
        },
        {
          label: 'Universities',
          href: '/#universities',
          items: [
            { label: 'Explore agriculture universities', href: '/#universities' },
            { label: 'University directory', href: '/agriculture-colleges' },
          ],
        },
        { label: 'Compare', href: '/#compare' },
        {
          label: 'Admissions',
          href: '/#admissions',
          items: [
            { label: 'Your admission journey', href: '/#admissions' },
            { label: 'Entrance exams', href: '/exams' },
            { label: 'Scholarships', href: '/scholarships' },
            { label: 'Talk to a counsellor', href: '/#guidance' },
          ],
        },
        { label: 'Guides', href: '/articles' },
      ],
      footer_columns: [
        {
          title: 'Programmes',
          links: [
            { label: 'B.Sc. Agriculture', href: '/bsc-agriculture' },
            { label: 'Agricultural Engineering', href: '/btech-agricultural-engineering' },
            { label: 'Horticulture', href: '/bsc-horticulture' },
            { label: 'Agribusiness', href: '/mba-agribusiness' },
          ],
        },
        {
          title: 'Universities',
          links: [
            { label: 'Explore universities', href: '/#universities' },
            { label: 'Compare universities', href: '/compare' },
            { label: 'Campus life & learning', href: '/#learning' },
            { label: 'Campus details', href: '/agriculture-colleges' },
          ],
        },
        {
          title: 'Admission guides',
          links: [
            { label: 'Choosing a degree', href: '/articles/bsc-agriculture-vs-agricultural-engineering' },
            { label: 'Comparing universities', href: '/blogs/compare-agriculture-campuses' },
            { label: 'Preparing for counselling', href: '/blogs/prepare-for-agriculture-counselling' },
            { label: 'All guides', href: '/articles' },
          ],
        },
        {
          title: 'Contact',
          links: [
            { label: 'Talk to a counsellor', href: '/#guidance' },
            { label: 'Get in touch', href: '/contact-us' },
            { label: 'About Agrishodh', href: '/about-us' },
            { label: 'FAQs', href: '/#faqs' },
          ],
        },
      ],
      footer_legal_links: [
        { label: 'Privacy policy', href: '/privacy-policy' },
        { label: 'Terms of use', href: '/terms-and-conditions' },
        { label: 'Disclaimer', href: '/disclaimer' },
        { label: 'Editorial policy', href: '/editorial-policy' },
        { label: 'Sitemap', href: '/sitemap' },
      ],
      footer_resource_link: {
        label: 'Official ICAR education resources',
        href: 'https://icar.gov.in/en',
      },
      default_seo: {
        metaTitle: 'Agrishodh — Agriculture Degrees, Universities & Admission Guidance',
        metaDescription:
          'Explore verified agriculture programmes, compare ICAR-aligned universities, fee structures, entrance exams, and scholarships across India.',
        keywords: 'Agrishodh, B.Sc Agriculture, Agricultural Engineering, ICAR Admission, State Agricultural Universities',
        metaRobots: 'index,follow',
        canonicalURL: 'https://agrishodh.com',
      },
    };

    if (existingSite) {
      await siteSettingDocs.update({ documentId: existingSite.documentId, data: siteSettingPayload as never });
    } else {
      await siteSettingDocs.create({ data: siteSettingPayload as never });
    }

    // -----------------------------------------------------------------------
    // 2. Programs (api::program.program) & Program Tabs (university-content)
    // -----------------------------------------------------------------------
    console.log('[3/8] Upserting programs and checking program tab-pages...');
    const programDocIdsBySlug = new Map<string, string>();
    const metaBySlug = new Map(HOME_PROGRAMMES.map((m) => [m.slug, m]));

    // Load all existing programs so we preserve universities/course/stream relations
    const existingPrograms = await app.documents('api::program.program').findMany({
      status: 'published',
      populate: ['universities', 'course', 'stream', 'course_mode', 'course_type', 'duration_type'],
      limit: 200,
    } as never);
    const existingProgMap = new Map<string, any>();
    for (const p of existingPrograms) {
      if (p.slug) existingProgMap.set(p.slug, p);
    }

    const progFiles = fs
      .readdirSync(PROGRAMMES_DIR)
      .filter(
        (f) =>
          f.endsWith('.json') &&
          !['cms-html-content-import-plan.json', 'content-contract.json', 'seo-audit.json'].includes(f)
      );

    for (let idx = 0; idx < progFiles.length; idx++) {
      const raw = JSON.parse(fs.readFileSync(path.join(PROGRAMMES_DIR, progFiles[idx]), 'utf8'));
      const doc = rebrandDeep(raw);
      const slug: string = doc.slug;
      if (!slug || !doc.name) continue;

      const meta = metaBySlug.get(slug);
      const existing = existingProgMap.get(slug);

      const isPG = String(doc.level).toLowerCase().includes('postgraduate');
      const isDip = String(doc.level).toLowerCase().includes('diploma');

      const durationNum = isPG || isDip ? 2 : slug === 'bvsc-animal-husbandry' ? 5.5 : 4;
      const highlights = (doc.overview?.highlights || [])
        .filter((h: any) => h?.label && h?.value)
        .map((h: any) => ({ key: String(h.label), value: String(h.value) }));

      const shortName = meta?.shortName || doc.short_name || doc.name;
      const navName = meta?.navName || doc.short_name || doc.name;
      const focus = meta?.focus || doc.discipline || 'Agricultural sciences';
      const subjectsSummary =
        meta?.subjects ||
        (doc.curriculum?.specialisations || []).slice(0, 3).join(', ') ||
        (doc.curriculum?.structure?.[0]?.courses || []).slice(0, 3).join(', ') ||
        'Core agricultural & allied sciences';
      const practicalTraining =
        meta?.practical ||
        (doc.curriculum?.practical_learning || []).map((x: any) => x.name).slice(0, 2).join(' & ') ||
        'Laboratory & field studies';
      const careerOutcomes =
        meta?.careers ||
        (doc.careers?.roles || []).map((r: any) => r.title).slice(0, 3).join(', ') ||
        'Research, extension & agribusiness';
      const topics =
        meta?.topics ||
        (doc.curriculum?.structure || []).slice(0, 3).map((s: any, tIdx: number) => ({
          title: s.stage,
          description: s.focus || (s.courses || []).slice(0, 3).join(', '),
          art: [6, 1, 3, 4, 2, 0, 7, 8][tIdx % 8],
        }));
      const officialSourceUrl =
        meta?.source ||
        doc.sources?.find((s: any) => s.kind === 'official' || s.kind === 'regulator')?.url ||
        'https://icar.gov.in/en';

      // Determine fallback taxonomy IDs if not already set on existing record
      let courseId = existing?.course?.documentId;
      if (!courseId) {
        if (slug.startsWith('msc-')) courseId = courseMap['msc-agriculture'];
        else courseId = courseMap[slug] || courseMap['bsc-agriculture'];
      }
      let streamId = existing?.stream?.documentId;
      if (!streamId) {
        if (slug.includes('horticulture') || slug.includes('fruit') || slug.includes('vegetable') || slug.includes('floriculture')) {
          streamId = streamMap.horticulture;
        } else if (slug.includes('engineering')) streamId = streamMap['agricultural-engineering'];
        else if (slug.includes('fisheries')) streamId = streamMap['fisheries-science'];
        else if (slug.includes('animal') || slug.includes('bvsc')) streamId = streamMap['veterinary-science-animal-husbandry'];
        else if (slug.includes('agribusiness')) streamId = streamMap['agribusiness-management'];
        else streamId = streamMap.agriculture;
      }

      const seoTitle = rebrandText(doc.seo?.title || `${doc.name} — Course, Eligibility & Jobs | Agrishodh`).slice(0, 200);
      const seoDesc = rebrandText(doc.seo?.description || doc.hero?.summary || doc.name).slice(0, 500);
      const seoKeywords = Array.isArray(doc.seo?.keywords)
        ? doc.seo.keywords.join(', ')
        : `${doc.name}, agriculture degree, Agrishodh`;

      const programPayload: Record<string, unknown> = {
        name: shortName,
        full_name: doc.name,
        short_name: shortName,
        nav_name: navName,
        focus,
        subjects_summary: subjectsSummary,
        practical_training: practicalTraining,
        career_outcomes: careerOutcomes,
        official_source_url: officialSourceUrl,
        topics,
        programme_content: doc,
        highlights,
        duration: existing?.duration ?? durationNum,
        duration_text: doc.duration || `${durationNum} years`,
        view_button_text: 'Explore syllabus',
        apply_button_text: 'Get programme guidance',
        show_apply_button: true,
        short_description: blocks(doc.hero?.summary || seoDesc),
        course: ref(courseId),
        stream: ref(streamId),
        course_mode: ref(existing?.course_mode?.documentId || modeFullTime || modeRegular),
        course_type: ref(existing?.course_type?.documentId || (isDip ? typeDiploma : typeDegree)),
        duration_type: ref(existing?.duration_type?.documentId || durYears),
        exams: refs([
          slug === 'bvsc-animal-husbandry'
            ? examTagMap['neet-ug-veterinary']
            : isPG
              ? examTagMap['icar-aieea-pg']
              : examTagMap['icar-cuet-ug'],
        ]),
        seo: {
          metaTitle: seoTitle,
          metaDescription: seoDesc,
          keywords: seoKeywords,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com/${slug}`,
        },
      };

      // Preserve existing linked universities if present
      if (existing?.universities?.length) {
        programPayload.universities = refs(existing.universities.map((u: any) => u.documentId));
      }

      const progDocId = await upsertBySlug('api::program.program', slug, programPayload);
      programDocIdsBySlug.set(slug, progDocId);

      // Check tab-pages/<slug>.json for university-content tabs
      const tabFile = path.join(PROGRAMMES_DIR, 'tab-pages', `${slug}.json`);
      if (fs.existsSync(tabFile)) {
        const existingTabs = await app.documents('api::university-content.university-content').findMany({
          filters: { program: { documentId: { $eq: progDocId } } },
          status: 'published',
          limit: 50,
        } as never);
        const existingTabSlugs = new Set(existingTabs.map((t: any) => t.secondary_slug || t.slug));

        const bundle = JSON.parse(fs.readFileSync(tabFile, 'utf8')) as {
          css?: string;
          tabs?: Array<{
            key: string;
            display: string;
            sectionKey?: string;
            heading?: string;
            titleSuffix?: string;
            metaDesc?: string;
            html: string;
          }>;
        };
        const validSectionKeys = new Set([
          'about', 'courses', 'fees', 'admission', 'examination', 'placements', 'faculty',
          'syllabus', 'eligibility', 'career', 'lms', 'overview', 'curriculum', 'universities',
          'faqs', 'scholarships', 'campus', 'research', 'hostel',
        ]);

        for (let tIdx = 0; tIdx < (bundle.tabs || []).length; tIdx++) {
          const tab = bundle.tabs![tIdx];
          if (existingTabSlugs.has(tab.key) || existingTabSlugs.has(`${slug}--${tab.key}`)) {
            continue;
          }
          const rawSectionKey = tab.sectionKey === 'colleges' ? 'universities' : (tab.sectionKey || 'about');
          const sectionKey = validSectionKeys.has(rawSectionKey) ? rawSectionKey : 'about';
          const canonicalPath = tab.key === 'overview' ? `/${slug}` : `/${slug}-${tab.key}`;
          await upsertBySlug('api::university-content.university-content', `${slug}--${tab.key}`, {
            name: `${doc.name} · ${tab.display}`,
            display_name: tab.display,
            heading: rebrandText(tab.heading || `${doc.name} — ${tab.display}`),
            secondary_slug: tab.key,
            section_key: sectionKey,
            position: tIdx + 1,
            program: ref(progDocId),
            seo: {
              metaTitle: rebrandText(`${tab.heading || doc.name} — ${tab.titleSuffix || tab.display} | Agrishodh`).slice(0, 200),
              metaDescription: rebrandText(tab.metaDesc || seoDesc).slice(0, 500),
              keywords: `${slug}, ${tab.display}, Agrishodh`,
              metaRobots: 'index,follow',
              canonicalURL: `https://agrishodh.com${canonicalPath}`,
            },
            content: [
              {
                __component: 'common.html-section',
                name: `${doc.name} · ${tab.display}`,
                code: {
                  html: rebrandText(tab.html),
                  css: bundle.css || '',
                },
              },
            ],
          });
        }
      }
    }

    // Ensure all published programs (including any university-specific ones) are tracked
    const allPublishedProgs = await app.documents('api::program.program').findMany({
      status: 'published',
      fields: ['slug', 'documentId'],
      limit: 200,
    } as never);
    for (const p of allPublishedProgs) {
      if (p.slug && p.documentId && !programDocIdsBySlug.has(p.slug)) {
        programDocIdsBySlug.set(p.slug, p.documentId);
      }
    }
    console.log(`  -> Upserted ${progFiles.length} core programme guides (total published: ${programDocIdsBySlug.size})`);

    // -----------------------------------------------------------------------
    // 3. Universities (api::university.university)
    // -----------------------------------------------------------------------
    console.log('[4/8] Upserting flagship & publication-runtime universities...');
    const pubRuntime = JSON.parse(fs.readFileSync(PUB_RUNTIME_PATH, 'utf8')) as {
      institutions: any[];
      states: any[];
      posts: any[];
    };

    const universityDocIdsBySlug = new Map<string, string>();
    const existingUnis = await app.documents('api::university.university').findMany({
      status: 'published',
      limit: 300,
    } as never);
    for (const u of existingUnis) {
      if (u.slug && u.documentId) universityDocIdsBySlug.set(u.slug, u.documentId);
    }

    // 3A. Publication runtime institutions (74 institutions)
    for (let idx = 0; idx < pubRuntime.institutions.length; idx++) {
      const inst = rebrandDeep(pubRuntime.institutions[idx]);
      const slug: string = inst.slug;
      if (!slug) continue;

      const shortMark =
        inst.identity?.short_name ||
        (inst.name || inst.title || slug)
          .replace(/[^a-zA-Z0-9\s]/g, '')
          .split(/\s+/)
          .filter((w: string) => !/^(of|and|the|in|for|college|university|institute|sciences|technology)$/i.test(w))
          .slice(0, 4)
          .map((w: string) => w[0]?.toUpperCase() || '')
          .join('') ||
        slug.slice(0, 4).toUpperCase();

      const ownershipRaw = String(inst.identity?.ownership || inst.identity?.kind || '').toLowerCase();
      const ownershipId =
        ownershipRaw.includes('deemed') || ownershipRaw.includes('central')
          ? ownCentral
          : ownershipRaw.includes('state') || ownershipRaw.includes('sau')
            ? ownSau
            : ownPrivate;

      const estYearRaw = inst.identity?.established ? Number.parseInt(String(inst.identity.established), 10) : NaN;
      const establishedYear = Number.isFinite(estYearRaw) && estYearRaw >= 1800 && estYearRaw <= 2100 ? estYearRaw : null;

      const guideOverride = FLAGSHIP_UNIVERSITY_GUIDES.find((g) => g.slug === slug);
      const classification = classifyInstitution(
        inst,
        programDocIdsBySlug,
        streamMap,
        courseMap,
        approvalIcar,
        approvalUgc,
        examTagMap
      );

      const uniDocId = await upsertBySlug('api::university.university', slug, {
        name: inst.name || inst.title,
        full_name: inst.identity?.short_name ? `${inst.name || inst.title} (${inst.identity.short_name})` : inst.title,
        city: inst.identity?.city || null,
        state: inst.identity?.state || null,
        country: 'India',
        address: inst.identity?.address || [inst.identity?.city, inst.identity?.state, 'India'].filter(Boolean).join(', '),
        ...(establishedYear ? { established_year: establishedYear } : {}),
        short_mark: guideOverride?.mark || shortMark,
        official_website: guideOverride?.source || inst.identity?.website || null,
        admissions_url: guideOverride?.admissions || inst.identity?.admissions_url || inst.identity?.website || null,
        short_description: guideOverride?.description || inst.summary || inst.description || null,
        agriculture_content: inst,
        ownership_type: ref(ownershipId),
        approvals: classification.approvals,
        streams: classification.streams,
        courses: classification.courses,
        programs: classification.programs,
        exams: classification.exams,
        course_modes: refs([modeRegular]),
        course_types: refs([typeDegree]),
        show_apply_button: true,
        show_similar_universities: true,
        apply_button_text: 'Enquire now',
        view_button_text: 'Explore campus',
        ...(guideOverride
          ? {
              highlights: guideOverride.highlights.map((h) => ({ key: h.key, value: h.value })),
              rating: 4.8,
            }
          : {}),
        seo: {
          metaTitle: rebrandText(inst.meta_title || `${inst.name || inst.title} — Courses, Fees & Admissions | Agrishodh`).slice(0, 200),
          metaDescription: rebrandText(inst.description || inst.summary || `${inst.name || inst.title} agriculture admissions and campus details.`).slice(0, 500),
          keywords: `${inst.name || inst.title}, ${inst.identity?.city || ''}, ${inst.identity?.state || ''}, Agrishodh`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com/university/${slug}`,
        },
      });
      universityDocIdsBySlug.set(slug, uniDocId);
    }

    // 3B. Flagship SAUs / Deemed Universities (PAU, TNAU, IARI + LPU program linking)
    for (let idx = 0; idx < FLAGSHIP_UNIVERSITY_GUIDES.length; idx++) {
      const g = FLAGSHIP_UNIVERSITY_GUIDES[idx];
      const ownershipId =
        g.ownershipSlug === 'central-icar-deemed-university'
          ? ownCentral
          : g.ownershipSlug === 'private-university'
            ? ownPrivate
            : ownSau;

      const linkedProgIds = g.programmeSlugs
        .map((ps) => programDocIdsBySlug.get(ps))
        .filter((id): id is string => Boolean(id));

      const linkedCourseIds = g.programmeSlugs
        .map((ps) => (ps.startsWith('msc-') ? courseMap['msc-agriculture'] : courseMap[ps]))
        .filter((id): id is string => Boolean(id));

      // For PAU, TNAU, IARI (not in publication-runtime.json), build clean agriculture_content
      const inPubRuntime = pubRuntime.institutions.some((i) => i.slug === g.slug);
      const flagshipAgriContent = inPubRuntime
        ? undefined
        : {
            id: g.slug,
            kind: 'University',
            slug: g.slug,
            path: `/university/${g.slug}`,
            name: g.name,
            title: `${g.name} (${g.mark})`,
            meta_title: `${g.name} (${g.mark}) — Courses, Fees, ICAR Cut-Off & Admissions | Agrishodh`,
            description: g.description,
            summary: g.description,
            byline: 'Agrishodh Editorial',
            reviewed_on: '2026-10-31',
            eyebrow: g.ownershipName,
            identity: {
              kind: g.ownershipSlug,
              short_name: g.mark,
              ownership: g.ownershipName,
              city: g.city,
              state: g.state,
              established: g.established,
              address: g.address,
              website: g.source,
              admissions_url: g.admissions,
            },
            sections: g.sections,
            toc: g.sections.map((s) => ({ id: s.id, title: s.heading })),
            faqs: [
              {
                question: `How can I apply to ${g.name} (${g.mark})?`,
                answer: `Admissions are conducted via CUET (ICAR-UG) / ICAR AIEEA (PG) all-India counselling as well as the university's official admissions portal (${g.admissions}).`,
              },
              {
                question: `Is ${g.name} ICAR accredited?`,
                answer: `Yes. ${g.name} holds ICAR recognition (${g.approvals.join(', ')}).`,
              },
            ],
            sources: [
              { id: 's1', title: `${g.name} Official Website`, url: g.source, kind: 'official', checked_on: '2026-10-31' },
              { id: 's2', title: `${g.name} Admissions Portal`, url: g.admissions, kind: 'official', checked_on: '2026-10-31' },
            ],
            related_universities: [],
            related_posts: [],
          };

      const flagshipBannerFileMap: Record<string, string> = {
        'punjab-agricultural-university': 'agrishodh-banner-field-engineering.jpg',
        'tamil-nadu-agricultural-university': 'agrishodh-banner-campus-life.jpg',
        'indian-agricultural-research-institute': 'agrishodh-banner-plant-science.jpg',
      };
      const flagshipBannerAsset = !inPubRuntime
        ? slideAssetByFileName.get(flagshipBannerFileMap[g.slug] || 'agrishodh-hero-campus.png') ||
          Array.from(slideAssetByFileName.values())[0]
        : undefined;

      const flagshipLogoAsset = !inPubRuntime
        ? await uploadLocalAsset(
            `images/institutions/${g.slug}/logo.png`,
            `${g.name} — logo`,
            `${g.name} official logo`
          )
        : null;

      const uniDocId = await upsertBySlug('api::university.university', g.slug, {
        name: g.name,
        full_name: `${g.name} (${g.mark})`,
        city: g.city,
        state: g.state,
        country: 'India',
        address: g.address,
        established_year: g.established,
        position: idx + 1,
        rating: 4.9,
        short_mark: g.mark,
        ...(flagshipBannerAsset ? { image: flagshipBannerAsset.id } : {}),
        ...(flagshipLogoAsset ? { logo: flagshipLogoAsset.id, card_logo: flagshipLogoAsset.id } : {}),
        official_website: g.source,
        admissions_url: g.admissions,
        short_description: g.description,
        ownership_type: ref(ownershipId),
        approvals: refs([approvalIcar, approvalUgc, ...(g.slug === 'tamil-nadu-agricultural-university' ? [approvalAicte] : [approvalNaac])]),
        streams: refs([streamMap.agriculture, streamMap['agricultural-engineering'], streamMap.horticulture, streamMap['agribusiness-management']]),
        courses: refs([...new Set(linkedCourseIds)]),
        course_modes: refs([modeRegular]),
        course_types: refs([typeDegree]),
        exams: refs([examTagMap['icar-cuet-ug'], examTagMap['icar-aieea-pg'], examTagMap['icar-aice-jrf-srf']]),
        programs: refs(linkedProgIds),
        highlights: g.highlights.map((h) => ({ key: h.key, value: h.value })),
        show_apply_button: true,
        show_similar_universities: true,
        apply_button_text: 'Enquire now',
        view_button_text: 'Explore campus',
        ...(flagshipAgriContent ? { agriculture_content: flagshipAgriContent } : {}),
        seo: {
          metaTitle: `${g.name} (${g.mark}) — Courses, Fees, ICAR Admissions | Agrishodh`.slice(0, 200),
          metaDescription: g.description.slice(0, 500),
          keywords: `${g.name}, ${g.mark}, ${g.city}, ${g.state}, ICAR admission, Agrishodh`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com/university/${g.slug}`,
        },
      });
      universityDocIdsBySlug.set(g.slug, uniDocId);
    }
    console.log(`  -> Upserted & published ${universityDocIdsBySlug.size} universities`);

    // -----------------------------------------------------------------------
    // 4. State Pages (api::master.master)
    // -----------------------------------------------------------------------
    console.log('[5/8] Upserting state master pages...');
    const nowIso = new Date().toISOString();
    for (const rawState of pubRuntime.states || []) {
      const state = rebrandDeep(rawState);
      if (!state?.slug) continue;
      const masterSlug = `agriculture-colleges-${state.slug}`;
      await upsertBySlug('api::master.master', masterSlug, {
        name: state.title,
        description: state.description || state.summary || `Agriculture colleges in ${state.name || state.slug}`,
        dateTime: nowIso,
        long_description: blocks(state.summary || state.description || state.title),
        editorial_content: state,
        seo: {
          metaTitle: rebrandText(state.meta_title || `${state.title} | Agrishodh`).slice(0, 200),
          metaDescription: rebrandText(state.description || state.summary || state.title).slice(0, 500),
          keywords: `agriculture colleges in ${state.slug.replace(/-/g, ' ')}, Agrishodh`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com${state.path || `/agriculture-colleges/${state.slug}`}`,
        },
      });
    }
    console.log(`  -> Upserted ${(pubRuntime.states || []).length} state pages into master`);

    // -----------------------------------------------------------------------
    // 4B. Editorial Posts (api::blog.blog) from publication-runtime.json
    // -----------------------------------------------------------------------
    console.log('[5B/8] Upserting editorial blogs, articles & news...');
    const validBlogTypes = new Set(['Articles', 'News', 'Press release', 'Blog']);
    let blogUpsertCount = 0;
    for (const rawPost of pubRuntime.posts || []) {
      const post = rebrandDeep(rawPost);
      if (!post?.slug || !post?.title) continue;

      const rawType = String(post.cms_type || post.kind || 'Articles');
      const postType = validBlogTypes.has(rawType) ? rawType : 'Articles';
      const sectionPath =
        postType === 'Blog' ? 'blogs' : postType === 'News' || postType === 'Press release' ? 'news' : 'articles';
      const canonicalPath = post.path || `/${sectionPath}/${post.slug}`;

      const relatedUniIds: string[] = Array.isArray(post.related_universities)
        ? (post.related_universities as any[])
            .map((ru: any) => universityDocIdsBySlug.get(String(ru?.slug || '')))
            .filter((id: string | undefined): id is string => Boolean(id))
        : [];

      const eventDateIso = post.event_date ? new Date(post.event_date).toISOString() : null;
      const reviewedAtIso = post.reviewed_on ? new Date(post.reviewed_on).toISOString() : null;
      const publishedDateIso = eventDateIso || reviewedAtIso || nowIso;

      await upsertBySlug('api::blog.blog', post.slug, {
        name: post.title,
        description: post.description || post.summary || null,
        type: postType,
        author_name: post.byline || 'Agrishodh Editorial',
        dateTime: publishedDateIso,
        ...(reviewedAtIso ? { reviewed_at: reviewedAtIso } : {}),
        long_description: blocks(post.summary || post.description || post.title),
        editorial_content: post,
        ...(relatedUniIds.length ? { universities: refs(Array.from(new Set(relatedUniIds))) } : {}),
        seo: {
          metaTitle: rebrandText(post.meta_title || `${post.title} | Agrishodh`).slice(0, 200),
          metaDescription: rebrandText(post.description || post.summary || post.title).slice(0, 500),
          keywords: `${post.title}, agriculture admissions, Agrishodh`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com${canonicalPath}`,
        },
      });
      blogUpsertCount++;
    }
    console.log(`  -> Upserted & published ${blogUpsertCount} editorial posts into blogs`);

    // -----------------------------------------------------------------------
    // 5. Examinations (api::examination.examination), Scholarships (api::scheme.scheme), Q&A
    // -----------------------------------------------------------------------
    console.log('[6/8] Upserting examinations, scholarships, and Q&A...');
    for (const ex of EXAMS_DATA) {
      const details = buildExamDetails(ex);
      const examStreamIds = (ex.streamSlugs || []).map((s) => streamMap[s]).filter(Boolean);
      const examCourseIds = (ex.courseSlugs || []).map((c) => courseMap[c]).filter(Boolean);
      const examUniIds = (ex.universitySlugs || [])
        .map((u) => universityDocIdsBySlug.get(u))
        .filter((id): id is string => Boolean(id));

      await upsertBySlug('api::examination.examination', ex.slug, {
        name: ex.name,
        full_name: ex.full_name,
        exam_mode: ex.exam_mode,
        exam_level: ex.exam_level,
        conducting_body: ex.conducting_body,
        official_website: ex.official_website,
        form_start_date: ex.form_start_date,
        form_closing_date: ex.form_closing_date,
        admit_card_date: ex.admit_card_date,
        examination_date: ex.examination_date,
        registration_fee: ex.registration_fee,
        position: ex.position,
        description: ex.description,
        eligibility: ex.eligibility,
        important_links: ex.important_links,
        exam_pattern: details.exam_pattern,
        syllabus_highlights: details.syllabus_highlights,
        counselling_steps: details.counselling_steps,
        faqs: details.faqs,
        streams: refs(examStreamIds),
        courses: refs(examCourseIds),
        universities: refs(examUniIds),
        seo: {
          metaTitle: `${ex.name} — Exam Dates, Eligibility, Syllabus & Counselling | Agrishodh`.slice(0, 200),
          metaDescription: ex.description.slice(0, 500),
          keywords: `${ex.name}, ${ex.slug}, agriculture entrance exam, Agrishodh`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com/exams/${ex.slug}`,
        },
      });
    }

    for (const sc of SCHOLARSHIPS_DATA) {
      const details = buildScholarshipDetails(sc);
      await upsertBySlug('api::scheme.scheme', sc.slug, {
        name: sc.name,
        full_name: sc.full_name,
        city: sc.city,
        state: sc.state,
        country: sc.country,
        establish: sc.establish,
        rating: sc.rating,
        show_apply_button: sc.show_apply_button,
        apply_button_text: sc.apply_button_text,
        view_button_text: sc.view_button_text,
        address: sc.address,
        pincode: sc.pincode,
        heading: sc.heading,
        provider: sc.provider,
        benefit_amount: sc.benefit_amount,
        official_portal: sc.official_portal,
        summary: sc.summary,
        eligibility_notes: sc.eligibility_notes,
        application_steps: details.application_steps,
        documents_required: details.documents_required,
        faqs: details.faqs,
        seo: {
          metaTitle: `${sc.name} — Stipend, Eligibility & Application | Agrishodh`.slice(0, 200),
          metaDescription: sc.summary.slice(0, 500),
          keywords: `${sc.name}, agriculture scholarship, ICAR scholarship, Agrishodh`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com/scholarships/${sc.slug}`,
        },
      });
    }

    for (const q of QNA_DATA) {
      const qStreamIds = (q.streamSlugs || []).map((s) => streamMap[s]).filter(Boolean);
      const qCourseIds = (q.courseSlugs || []).map((c) => courseMap[c]).filter(Boolean);
      const qUniIds = (q.universitySlugs || [])
        .map((u) => universityDocIdsBySlug.get(u))
        .filter((id): id is string => Boolean(id));

      const qDocId = await upsertBySlug('api::question.question', q.slug, {
        title: q.title,
        body: q.body,
        author_name: q.author_name,
        views: q.views,
        streams: refs(qStreamIds),
        courses: refs(qCourseIds),
        universities: refs(qUniIds),
      });

      const existingAnswers = await app.documents('api::answer.answer').findMany({
        filters: { question: { documentId: { $eq: qDocId } } },
        status: 'published',
        limit: 20,
      } as never);

      for (const ans of q.answers) {
        const already = existingAnswers.find(
          (ea: any) => ea.author_name === ans.author_name || ea.body === ans.body
        );
        if (already) {
          await app.documents('api::answer.answer').update({
            documentId: already.documentId,
            data: {
              body: ans.body,
              author_name: ans.author_name,
              is_expert: ans.is_expert,
              is_accepted: ans.is_accepted,
              question: ref(qDocId),
            } as never,
            status: 'published',
          } as never);
        } else {
          await app.documents('api::answer.answer').create({
            data: {
              body: ans.body,
              author_name: ans.author_name,
              is_expert: ans.is_expert,
              is_accepted: ans.is_accepted,
              question: ref(qDocId),
            } as never,
            status: 'published',
          } as never);
        }
      }
    }
    console.log(`  -> Upserted ${EXAMS_DATA.length} exams, ${SCHOLARSHIPS_DATA.length} scholarships, ${QNA_DATA.length} Q&As`);

    // -----------------------------------------------------------------------
    // 6. Mentors, Testimonials, Legal, About Us, Contact Us, Social
    // -----------------------------------------------------------------------
    console.log('[7/8] Upserting mentors, testimonials, legal, about-us, contact-us, social...');
    for (const m of MENTORS_DATA) {
      const mStreamIds = (m.streamSlugs || []).map((s) => streamMap[s]).filter(Boolean);
      const mCourseIds = (m.courseSlugs || []).map((c) => courseMap[c]).filter(Boolean);

      await upsertBySlug('api::mentor-profile.mentor-profile', m.slug, {
        display_name: m.display_name,
        headline: m.headline,
        bio: m.bio,
        experience_years: m.experience_years,
        languages: m.languages,
        is_accepting_bookings: m.is_accepting_bookings,
        session_minutes: m.session_minutes,
        availability: DEFAULT_AVAILABILITY,
        streams: refs(mStreamIds),
        courses: refs(mCourseIds),
        seo: {
          metaTitle: `${m.display_name} — Agriculture Admission Mentor | Agrishodh`.slice(0, 200),
          metaDescription: m.headline.slice(0, 500),
          keywords: `${m.display_name}, agriculture mentor, admission counselling, Agrishodh`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com/mentors/${m.slug}`,
        },
      });
    }

    for (const t of TESTIMONIALS_DATA) {
      const uniDocId = universityDocIdsBySlug.get(t.universitySlug);
      await upsertBySlug('api::testimonial.testimonial', t.slug, {
        name: t.name,
        quote: t.quote,
        role: t.role,
        rating: t.rating,
        position: t.position,
        ...(uniDocId ? { university: ref(uniDocId) } : {}),
      });
    }

    for (const lg of LEGAL_PAGES_DATA) {
      await upsertBySlug('api::legal.legal', lg.slug, {
        name: lg.name,
        effective_date: lg.effective_date,
        description: lg.description,
        seo: {
          metaTitle: `${lg.name} — Agrishodh`.slice(0, 200),
          metaDescription: `Official ${lg.name} for Agrishodh (agrishodh.com) agriculture education and admission guidance platform.`.slice(0, 500),
          keywords: `${lg.name}, Agrishodh, agriculture admissions`,
          metaRobots: 'index,follow',
          canonicalURL: `https://agrishodh.com/${lg.slug}`,
        },
      });
    }

    // About Us single type
    const aboutDocs = app.documents('api::about-us.about-us');
    const existingAbout = await aboutDocs.findFirst({ status: 'published' } as never) ?? (await aboutDocs.findFirst());
    const aboutPayload = {
      name: 'About Agrishodh — On-Campus Agriculture Education & Admissions Platform',
      seo: {
        metaTitle: 'About Agrishodh — On-Campus Agriculture Education & Admissions Platform',
        metaDescription:
          'Learn how Agrishodh researches 70+ Indian agricultural universities, 18 ICAR-aligned degree programmes, entrance exams, and scholarships to help students make informed campus decisions.',
        keywords: 'About Agrishodh, agriculture education India, ICAR universities',
        metaRobots: 'index,follow',
        canonicalURL: 'https://agrishodh.com/about-us',
      },
      content: [
        {
          __component: 'common.rich-text',
          heading: 'Clarity for every agriculture aspirant.',
          body: blocks(
            'Agrishodh was built to solve a critical information gap in Indian higher education: students and parents comparing on-campus agriculture degrees often face scattered PDF notifications, unclear ICAR accreditation claims, and incomplete fee breakdowns.',
            'We compile and cross-verify official prospectuses, ICAR NAEAB public registers, State Agricultural University (SAU) counselling bulletins, and 6th Deans’ Committee curriculum frameworks so you can evaluate programmes on real academic merit—instructional farm acreage, laboratory depth, RAWE field training, and verified admission pathways.'
          ),
        },
        {
          __component: 'common.highlight-list',
          name: 'Agrishodh Research Coverage',
          items: [
            {
              key: '74+ Profiled Institutions',
              value: 'State Agricultural Universities (SAUs), ICAR Deemed Universities, Central Universities, and audited private agriculture colleges.',
            },
            {
              key: '18 ICAR-Aligned Degree Guides',
              value: 'Covering B.Sc. (Hons.) Agriculture, Horticulture, Forestry, B.Tech. Agricultural Engineering, B.V.Sc. & A.H., M.Sc. Agronomy, and MBA Agribusiness.',
            },
            {
              key: '12+ Entrance Exam Roadmaps',
              value: 'Detailed syllabus, subject-combination rules, and counselling calendars for CUET (ICAR-UG), ICAR AIEEA (PG), UPCATET, JET, MHT-CET, and KCET.',
            },
            {
              key: '100% Source-Cited Editorial Policy',
              value: 'Every university profile links directly to official university domains and public statutory records—never synthetic fee promises.',
            },
          ],
        },
      ],
      page_content: {
        eyebrow: 'About Agrishodh',
        heading: 'Clarity for every agriculture aspirant.',
        intro:
          'Source-verified academic discovery for on-campus agriculture, horticulture, agricultural engineering, and allied sciences in India.',
        metrics: [
          { value: '74+', label: 'Profiled Institutions', detail: 'SAUs, ICAR Deemed Universities, Central Universities & audited private campuses.' },
          { value: '18', label: 'ICAR-Aligned Degree Guides', detail: 'UG, PG & Diploma guides structured on ICAR Deans’ Committee frameworks.' },
          { value: '12+', label: 'Entrance Exam Roadmaps', detail: 'CUET (ICAR-UG), ICAR AIEEA (PG), UPCATET, Rajasthan JET, MHT-CET, KCET & EAPCET.' },
          { value: '100%', label: 'Source-Cited Editorial Policy', detail: 'Direct links to official university domains and statutory ICAR NAEAB registers.' },
        ],
        cta: {
          heading: 'Have a question about your agriculture degree options?',
          description:
            'Speak with an Agrishodh admission mentor to compare State Agricultural Universities, verify ICAR accreditation scope, and plan your entrance counselling.',
        },
      },
    };
    if (existingAbout) {
      await aboutDocs.update({ documentId: existingAbout.documentId, data: aboutPayload as never, status: 'published' } as never);
    } else {
      await aboutDocs.create({ data: aboutPayload as never, status: 'published' } as never);
    }

    // Contact Us single type
    const contactDocs = app.documents('api::contact-us.contact-us');
    const existingContact = await contactDocs.findFirst({ status: 'published' } as never) ?? (await contactDocs.findFirst());
    const contactPayload = {
      name: 'Contact Us — Agrishodh Agriculture Admissions & Counselling Desk',
      seo: {
        metaTitle: 'Contact Us — Agrishodh Agriculture Admissions & Counselling Desk',
        metaDescription:
          'Contact Agrishodh for on-campus agriculture programme guidance, State Agricultural University vs. private campus comparisons, and ICAR / State CET counselling support.',
        keywords: 'Contact Agrishodh, agriculture counselling desk, ICAR admission help',
        metaRobots: 'index,follow',
        canonicalURL: 'https://agrishodh.com/contact-us',
      },
      content: [
        {
          __component: 'common.rich-text',
          heading: 'Good campus decisions start with verified facts.',
          body: blocks(
            'Tell us which agricultural programme interests you—such as B.Sc. (Hons.) Agriculture, B.Tech. Agricultural Engineering, Horticulture, or MBA Agribusiness—and whether you are applying through CUET (ICAR-UG), a State CET, or direct university merit.',
            `Email: ${contactEmail} | Phone: ${contactPhone} | Office Hours: Mon–Sat, 9:30 AM – 6:30 PM IST (New Delhi, India).`
          ),
        },
        {
          __component: 'common.highlight-list',
          name: 'Agriculture Admissions Desk',
          items: [
            {
              key: 'Counselling Hours (IST)',
              value: 'Mon – Sat · 9:30 AM to 6:30 PM IST — Dedicated callback support during active ICAR AIQ and State CET choice-filling windows.',
            },
            {
              key: 'What We Help Verify',
              value: 'ICAR Scope, Fees & Farm Facilities — Degree-specific accreditation checks, 4-year residential fee structures, and scholarship eligibility.',
            },
          ],
        },
      ],
      page_content: {
        eyebrow: 'Agriculture Admissions Desk',
        heading: 'Good campus decisions start with verified facts.',
        description:
          'Ask about an on-campus agriculture degree, ICAR accreditation, entrance exams, or university shortlisting. An academic advisor will get back to you.',
        email: contactEmail,
        phone: contactPhone,
        address: 'New Delhi, India',
        hours: 'Mon – Sat · 9:30 AM to 6:30 PM IST',
      },
    };
    if (existingContact) {
      await contactDocs.update({ documentId: existingContact.documentId, data: contactPayload as never, status: 'published' } as never);
    } else {
      await contactDocs.create({ data: contactPayload as never, status: 'published' } as never);
    }

    // Social links
    const socialsData = [
      { name: 'LinkedIn', label: 'Agrishodh on LinkedIn', icon: 'linkedin', link: 'https://www.linkedin.com/company/agrishodh' },
      { name: 'YouTube', label: 'Agrishodh on YouTube', icon: 'youtube', link: 'https://www.youtube.com/@agrishodh' },
      { name: 'Instagram', label: 'Agrishodh on Instagram', icon: 'instagram', link: 'https://www.instagram.com/agrishodh' },
      { name: 'X', label: 'Agrishodh on X', icon: 'twitter', link: 'https://x.com/agrishodh' },
    ];
    const socialDocs = app.documents('api::social.social');
    const existingSocials = await socialDocs.findMany({ status: 'published', limit: 20 } as never);
    for (const s of socialsData) {
      const found = existingSocials.find((es: any) => es.name === s.name || es.icon === s.icon);
      if (found) {
        await socialDocs.update({ documentId: found.documentId, data: s as never, status: 'published' } as never);
      } else {
        await socialDocs.create({ data: s as never, status: 'published' } as never);
      }
    }

    // -----------------------------------------------------------------------
    // 7. Homepage (api::home.home) with Hero Slides & All New Fields
    // -----------------------------------------------------------------------
    console.log('[8/8] Updating homepage (api::home.home)...');
    const heroSlidesPayload = [];
    for (const s of slideConfigs) {
      const imgAsset = slideAssetByFileName.get(s.fileName);
      const progId = programDocIdsBySlug.get(s.programSlug);
      heroSlidesPayload.push({
        eyebrow: s.eyebrow,
        tag: s.tag,
        heading: s.heading,
        description: s.description,
        image_alt: s.image_alt,
        media_type: 'image',
        ...(imgAsset ? { desktop_image: imgAsset.id } : {}),
        link: s.link,
        link_target: 'self',
        cta_label: s.cta_label,
        ...(progId ? { offering_program: ref(progId) } : {}),
      });
    }

    // Order featured_programs with flagship 6 first, then the remaining programs
    const flagshipProgOrder = [
      'bsc-agriculture',
      'btech-agricultural-engineering',
      'bsc-horticulture',
      'mba-agribusiness',
      'msc-agronomy',
      'diploma-agriculture',
    ];
    const orderedFeaturedProgramIds = [
      ...flagshipProgOrder.map((s) => programDocIdsBySlug.get(s)).filter((id): id is string => Boolean(id)),
      ...Array.from(programDocIdsBySlug.entries())
        .filter(([slug]) => !flagshipProgOrder.includes(slug))
        .map(([, id]) => id),
    ];

    const topUniSlugs = [
      'punjab-agricultural-university',
      'tamil-nadu-agricultural-university',
      'indian-agricultural-research-institute',
      'lovely-professional-university',
      'chandigarh-university',
    ];
    const featuredUniversitiesPayload = topUniSlugs
      .map((s) => universityDocIdsBySlug.get(s))
      .filter((id): id is string => Boolean(id))
      .map((id) => ({ university: ref(id) }));

    const learningFieldAsset = slideAssetByFileName.get('agrishodh-banner-field-engineering.jpg') ?? workshopAsset;
    const homeDocs = app.documents('api::home.home');
    const existingHome = (await homeDocs.findFirst({ status: 'published' } as never)) ?? (await homeDocs.findFirst());

    const homePayload = {
      name: 'Agrishodh — Agriculture Degrees, Universities & Admission Guidance',
      hero_eyebrow: 'India’s agriculture education platform',
      hero_heading: 'Study agriculture.\nEngineer your next step.',
      hero_description:
        'Explore verified agriculture programmes, compare university curricula and facilities, and get personalised admission guidance.',
      hero_search_placeholder: 'Search B.Sc Agriculture, Agri Engineering, PAU, TNAU…',
      hero_cta_label: 'Find programmes',
      popular_searches: [
        { label: 'B.Sc. Agriculture', programmeSlug: 'bsc-agriculture', action: 'programme' },
        { label: 'Agri Engineering', programmeSlug: 'btech-agricultural-engineering', action: 'programme' },
        { label: 'Horticulture', programmeSlug: 'bsc-horticulture', action: 'programme' },
        { label: 'Agribusiness', programmeSlug: 'mba-agribusiness', action: 'programme' },
        { label: 'Free Counselling', programmeSlug: null, action: 'counselling' },
      ],
      hero_slides: heroSlidesPayload,
      services_eyebrow: 'How Agrishodh helps you',
      service_links: [
        {
          title: 'Explore programmes',
          description: 'Discover agriculture and agritech degrees that match your interests.',
          href: '#programmes',
          icon_name: 'BookOpen',
        },
        {
          title: 'Compare universities',
          description: 'Look at programmes, campus life and admission details side by side.',
          href: '#universities',
          icon_name: 'Building2',
        },
        {
          title: 'Admission guidance',
          description: 'Get expert support at every step of your application journey.',
          href: '#guidance',
          icon_name: 'UsersRound',
        },
      ],
      programs_header: {
        eyebrow: 'Programme explorer',
        heading: 'Explore your agriculture degree.',
      },
      featured_programs: refs(orderedFeaturedProgramIds),
      universities_header: {
        eyebrow: 'University directory',
        heading: 'Find the right campus for your course.',
        description:
          'Compare State Agricultural Universities, Central Deemed Institutes, and audited private campuses.',
        cta_label: 'Explore all campuses',
        cta_link: '/agriculture-colleges',
      },
      featured_universities: featuredUniversitiesPayload,
      campus_check_card: {
        heading: 'Look beyond the name.',
        description: 'Choose a university that fits your learning style and goals. Here are some key things to explore:',
        items: [
          { label: 'Curriculum', icon: 'BookOpen', action: 'guide', guideId: 'university-learning' },
          { label: 'Practical learning', icon: 'FlaskConical', action: 'link', href: '#learning' },
          { label: 'Facilities', icon: 'Building2', action: 'guide', guideId: 'university-learning' },
        ],
      },
      ...(learningFieldAsset ? { learning_photo: learningFieldAsset.id } : {}),
      learning_section: {
        eyebrow: 'Study areas & practical learning',
        heading: 'Learn the technology behind modern agriculture.',
        cta_label: 'Explore study areas',
        photo_url: learningFieldAsset?.url || '/uploads/agrishodh_banner_field_engineering_c549e4351a.jpg',
        photo_alt: 'Indian agriculture students in an experimental university field with a modern smart tractor and irrigation equipment',
        items: [
          {
            icon: 'Drone',
            title: 'Precision & drone systems',
            text: 'Learn about remote sensing, GIS and data-driven farming.',
            programmeSlug: 'btech-agricultural-engineering',
          },
          {
            icon: 'Sprout',
            title: 'Soil and water engineering',
            text: 'Study irrigation systems, water management and land development.',
            programmeSlug: 'btech-agricultural-engineering',
          },
          {
            icon: 'Factory',
            title: 'Food processing engineering',
            text: 'Understand post-harvest technology and food processing systems.',
            programmeSlug: 'btech-agricultural-engineering',
          },
        ],
      },
      compare_header: {
        eyebrow: 'Make an informed choice',
        heading: 'Which agriculture pathway fits you?',
        cta_label: 'Compare these programmes',
      },
      comparison_section: {
        rows: [
          { label: 'Study focus', key: 'focus', icon: 'Compass' },
          { label: 'Core subjects', key: 'subjects_summary', icon: 'BookOpen' },
          { label: 'Hands-on learning', key: 'practical_training', icon: 'UsersRound' },
          { label: 'Career areas', key: 'career_outcomes', icon: 'Layers3' },
        ],
        defaultSlugs: ['bsc-agriculture', 'btech-agricultural-engineering'],
      },
      admissions_section: {
        eyebrow: 'Admission guidance',
        heading: 'Plan your admission, step by step.',
        steps: [
          {
            icon: 'BookOpen',
            title: 'Choose a programme',
            text: 'Explore degree options, understand subject areas and find the right fit for your interests.',
            target: '#programmes',
          },
          {
            icon: 'Building2',
            title: 'Compare universities',
            text: 'Look at curricula, campus life, facilities and admission details side by side.',
            target: '#universities',
          },
          {
            icon: 'UsersRound',
            title: 'Get counselling',
            text: 'Talk to our counsellors about your options and clarify your next steps.',
            target: '#guidance',
          },
        ],
        checklist_heading: 'Prepare your questions.',
        checklist_description: 'Use this checklist to have a more informed conversation with universities and counsellors.',
        checklist_items: [
          {
            icon: 'BookOpen',
            title: 'Curriculum',
            text: 'What subjects are covered? Can I choose electives? Is there practical learning?',
          },
          {
            icon: 'ClipboardCheck',
            title: 'Eligibility',
            text: 'What are the academic requirements? Are there subject prerequisites?',
          },
          {
            icon: 'Building2',
            title: 'Campus learning',
            text: 'What kind of practical facilities are available? Are there projects or field visits?',
          },
        ],
        cta_label: 'Explore admission guides',
      },
      admission_resources: ADMISSION_RESOURCES,
      pathway_section: {
        eyebrow: 'From degree to career',
        heading: 'See where your studies could lead.',
        note: 'Explore programme-specific requirements and opportunities.',
        columns: ['Degree programme', 'What you’ll study', 'Explore career areas', 'Actions'],
        programmeSlugs: ['bsc-agriculture', 'btech-agricultural-engineering', 'mba-agribusiness'],
      },
      guides_section: {
        eyebrow: 'Student guides',
        heading: 'Build a clearer shortlist.',
        items: HOME_GUIDES,
      },
      news_header: {
        eyebrow: 'News & updates',
        heading: 'Agriculture education updates.',
        cta_label: 'View all',
        cta_link: '/articles',
      },
      articles_header: {
        eyebrow: 'From the Agrishodh blog',
        heading: 'Practical reading for your shortlist.',
        cta_label: 'Explore guides',
        cta_link: '/blogs',
      },
      faqs_header: {
        eyebrow: 'Common questions',
        heading: 'Find quick answers.',
        description:
          'Clear answers on agricultural streams, ICAR accreditation, entrance exams, and university comparisons.',
        cta_label: 'Request free counselling',
        cta_link: '#guidance',
      },
      exams_header: {
        eyebrow: 'Entrance Examinations',
        heading: 'Agriculture Entrance Exams',
        cta_label: 'Explore all exams',
        cta_link: '/exams',
      },
      scholarships_header: {
        eyebrow: 'Scholarships & Fellowships',
        heading: 'Fund Your Agriculture Degree',
        cta_label: 'View all scholarships',
        cta_link: '/scholarships',
      },
      qna_header: {
        eyebrow: 'Peer & Advisor Q&A',
        heading: 'Questions from Agriculture Aspirants',
        cta_label: 'Browse Q&A',
        cta_link: '/qna',
      },
      testimonials_header: {
        eyebrow: 'Student Voices',
        heading: 'From Agrishodh Campuses',
        cta_label: 'Compare universities',
        cta_link: '/compare',
      },
      faqs: HOME_FAQS,
      guidance_section: {
        eyebrow: 'Admission counselling',
        heading: 'Talk through your next step.',
        subheading: 'Get personalised guidance on programmes, universities and your admission journey.',
        description:
          'Our counsellors can help you understand your options, answer your questions and plan your next steps with clarity.',
        badge_label: 'B.Sc. Agriculture ↔ Agricultural Engineering',
        privacy_label: 'I agree to be contacted by the Agrishodh team for counselling and guidance.',
      },
      detail_defaults: {
        admissionSteps: [
          {
            title: 'Explore your programme',
            description: 'Read the curriculum, study format and practical learning opportunities.',
          },
          {
            title: 'Check the requirements',
            description: 'Confirm eligibility, the admission route, documents and current fees.',
          },
          {
            title: 'Plan your application',
            description: 'Follow the university’s application process and published dates.',
          },
        ],
        programmeFaqs: [
          {
            question: 'How do I know whether this programme fits me?',
            answer:
              'Compare the subjects, learning experience and practical work with your interests. Explore the actual university curriculum before choosing a degree.',
          },
          {
            question: 'Are fees and eligibility the same at every university?',
            answer:
              'No. Fees, required subjects, academic criteria and admission routes can differ. Use the current information for the university and campus you are considering.',
          },
          {
            question: 'Where can I find the exact syllabus?',
            answer:
              'Read the programme syllabus or curriculum published by your chosen university. Subject names and specialisations can vary between institutions.',
          },
          {
            question: 'Can I discuss my options with a counsellor?',
            answer:
              'Yes. Request a callback to discuss programme choices, university options and the questions to check before applying.',
          },
        ],
        universityFaqs: [
          {
            question: 'How do I choose a programme at this university?',
            answer:
              'Start with the subject areas you enjoy, then compare the curriculum, practical learning and entry requirements for the exact programme and campus.',
          },
          {
            question: 'Where can I check the current fees and admission dates?',
            answer:
              'Use the university’s latest admission notice and fee schedule. Check what is included in tuition and whether accommodation, examinations or other charges are separate.',
          },
          {
            question: 'Does an accreditation cover every course and campus?',
            answer:
              'Accreditation may apply to a particular college, school or programme for a defined period. Check the exact scope and validity for the course and campus you choose.',
          },
          {
            question: 'Can Agrishodh help me prepare my shortlist?',
            answer:
              'Yes. Share your academic background and programme interests with a counsellor to discuss your options and prepare questions for the university.',
          },
        ],
        modalCopy: {
          badge: 'Free Admission Guidance',
          heading: 'Speak with an Agriculture Counsellor',
          subheading:
            'Get personalised clarity on curriculum, ICAR recognition, university cut-offs, fee structures, and application timelines.',
          submitLabel: 'Request Free Counselling',
          successHeading: 'Request Received!',
          programmeCheckNote:
            'Review the detailed ICAR curriculum, practical facilities (RAWE/ELP), eligibility requirements, fees and participating universities on our dedicated programme guide.',
          comparisonNote:
            'Use this as a starting point, then check programme-specific details with the university.',
        },
        universityQuestionsChecklist: [
          { title: 'Curriculum', text: 'What subjects are covered? How much practical learning is included?' },
          {
            title: 'Eligibility & fees',
            text: 'What are the academic requirements, admission route and total charges?',
          },
          {
            title: 'Campus experience',
            text: 'What learning facilities, accommodation and student support are available?',
          },
        ],
        campusLearningChecklist: [
          'What laboratories and practical facilities are used by your programme?',
          'Are field visits, design projects or research opportunities part of the curriculum?',
          'What accommodation and student support options are available?',
        ],
        universityCompareChecklist: [
          'Review the programme curriculum',
          'Explore laboratories and campus facilities',
          'Check current fees and eligibility',
          'Confirm the official admission process',
        ],
      },
      section_visibility: {
        programmes: true,
        universities: true,
        compare: true,
        spotlight: true,
        services: true,
        learning: true,
        admissions: true,
        pathways: true,
        guides: true,
        howItWorks: true,
        testimonials: true,
        mentors: false,
        exams: true,
        scholarships: true,
        qna: true,
        faq: true,
        news: true,
        blogs: true,
        callback: true,
      },
      seo: {
        metaTitle: 'Agrishodh — Agriculture Degrees, Universities & Admission Guidance',
        metaDescription:
          'Explore agriculture and agricultural engineering degrees, compare universities and practical learning, and get personalised admission guidance on Agrishodh.',
        keywords: 'Agrishodh, B.Sc Agriculture, Agricultural Engineering, ICAR, Agriculture Universities',
        metaRobots: 'index,follow',
        canonicalURL: 'https://agrishodh.com/',
      },
    };

    if (existingHome) {
      await homeDocs.update({
        documentId: existingHome.documentId,
        data: homePayload as never,
        status: 'published',
      } as never);
    } else {
      await homeDocs.create({ data: homePayload as never, status: 'published' } as never);
    }

    // -----------------------------------------------------------------------
    // 8. Database-Wide Brand Cleanup via mysql2/promise
    // -----------------------------------------------------------------------
    console.log('[Cleanup] Running database-wide brand cleanup (Agrico/RS/Gedu/CollegeVidya -> Agrishodh)...');
    const BRAND_DETECT_RE = /\b(Agrico|agrico\.in|RS Education|RS blog|GeduConnect|Gedu|CollegeVidya)\b/i;
    const hasResidualBrand = (raw: string): boolean => {
      if (!raw) return false;
      return BRAND_DETECT_RE.test(raw.replace(PROTECTED_TOKEN_RE, ''));
    };

    const cleanupTargets: Array<{ table: string; columns: string[] }> = [
      { table: 'universities', columns: ['name', 'full_name', 'heading', 'short_description', 'agriculture_content'] },
      { table: 'university_contents', columns: ['name', 'heading', 'display_name'] },
      { table: 'programs', columns: ['name', 'full_name', 'short_name', 'nav_name', 'short_description', 'programme_content'] },
      { table: 'blogs', columns: ['name', 'description', 'author_name', 'long_description', 'editorial_content'] },
      { table: 'components_shared_seos', columns: ['meta_title', 'meta_description', 'keywords', 'canonical_url'] },
      { table: 'legals', columns: ['name', 'description'] },
      { table: 'homes', columns: ['name', 'hero_eyebrow', 'hero_heading', 'hero_description'] },
      { table: 'site_settings', columns: ['contact_email', 'footer_tagline', 'brand_name', 'counselling_desk_name'] },
      { table: 'components_common_html_sections', columns: ['name', 'code'] },
    ];

    let totalCleanedRows = 0;
    for (const target of cleanupTargets) {
      const [colInfos] = await dbConn.query<any[]>(`SHOW COLUMNS FROM \`${target.table}\``);
      const validCols = new Set(colInfos.map((c) => c.Field));
      const cols = target.columns.filter((c) => validCols.has(c));
      if (!cols.length) continue;

      const selectCols = ['id', ...cols.map((c) => `\`${c}\``)].join(', ');
      const [rows] = await dbConn.query<any[]>(`SELECT ${selectCols} FROM \`${target.table}\``);

      for (const row of rows) {
        const updates: Record<string, unknown> = {};
        let dirty = false;

        for (const col of cols) {
          const val = row[col];
          if (val === null || val === undefined) continue;

          if (typeof val === 'string') {
            if (hasResidualBrand(val)) {
              const cleaned = rebrandText(val);
              if (cleaned !== val) {
                updates[col] = cleaned;
                dirty = true;
              }
            }
          } else if (typeof val === 'object') {
            const serialized = JSON.stringify(val);
            if (hasResidualBrand(serialized)) {
              const cleanedObj = rebrandDeep(val);
              const cleanedStr = JSON.stringify(cleanedObj);
              if (cleanedStr !== serialized) {
                updates[col] = cleanedStr;
                dirty = true;
              }
            }
          }
        }

        if (dirty) {
          const setClause = Object.keys(updates)
            .map((k) => `\`${k}\` = ?`)
            .join(', ');
          await dbConn.query(
            `UPDATE \`${target.table}\` SET ${setClause} WHERE id = ?`,
            [...Object.values(updates), row.id]
          );
          totalCleanedRows++;
        }
      }
    }
    console.log(`  -> Cleaned brand strings across ${totalCleanedRows} DB rows`);

    // -----------------------------------------------------------------------
    // Final Row Count Report
    // -----------------------------------------------------------------------
    const reportTables = [
      'site_settings',
      'homes',
      'programs',
      'universities',
      'university_contents',
      'masters',
      'examinations',
      'schemes',
      'questions',
      'answers',
      'mentor_profiles',
      'testimonials',
      'legals',
      'about_uses',
      'contact_uses',
      'socials',
      'blogs',
      'courses',
      'streams',
    ];
    console.log(`\n=== Final MySQL \`${dbName}\` Row Counts ===`);
    for (const tbl of reportTables) {
      const [cols] = await dbConn.query<any[]>(`SHOW COLUMNS FROM \`${tbl}\``);
      const hasPublished = cols.some((c) => c.Field === 'published_at');
      const query = hasPublished
        ? `SELECT COUNT(*) AS total, SUM(CASE WHEN published_at IS NOT NULL THEN 1 ELSE 0 END) AS published FROM \`${tbl}\``
        : `SELECT COUNT(*) AS total, COUNT(*) AS published FROM \`${tbl}\``;
      const [[counts]] = await dbConn.query<any[]>(query);
      console.log(`  ${tbl.padEnd(22)} total=${counts.total}  published=${counts.published}`);
    }

    // Residual brand verification check (word-boundary aware so pgpagricollege.ac.in
    // and RS Educational and Charitable Trust are not false-flagged)
    const [htmlRows] = await dbConn.query<any[]>(
      'SELECT code FROM components_common_html_sections WHERE code IS NOT NULL'
    );
    const residualHtmlCount = htmlRows.filter((r) => {
      const text = typeof r.code === 'string' ? r.code : JSON.stringify(r.code);
      return hasResidualBrand(text);
    }).length;

    const [seoRows] = await dbConn.query<any[]>(
      'SELECT meta_title, meta_description, canonical_url FROM components_shared_seos'
    );
    const residualSeoCount = seoRows.filter((r) =>
      [r.meta_title, r.meta_description, r.canonical_url].some(
        (v) => typeof v === 'string' && hasResidualBrand(v)
      )
    ).length;

    const [preservedImg] = await dbConn.query<any[]>(
      "SELECT COUNT(*) AS cnt FROM files WHERE url LIKE '/images/%' OR url LIKE '/uploads/%'"
    );
    console.log('\n=== Verification Checks ===');
    console.log('  Residual brand HTML sections:', residualHtmlCount);
    console.log('  Residual brand SEO rows:     ', residualSeoCount);
    console.log('  Intact media files:          ', preservedImg[0].cnt);

    console.log('\n=== Agrishodh Full CMS Seeder Completed Successfully ===');
  } finally {
    await dbConn.end();
    await app.destroy();
  }
}

main()
  .then(() => process.exit(0))
  .catch((err) => {
    console.error('Seeder failed:', err);
    process.exit(1);
  });

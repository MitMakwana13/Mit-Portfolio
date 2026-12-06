// Every fact on the site comes from Mit's resume (public/Mit_Makwana_Resume.pdf).

export const EMAIL = 'meetmakwana2004@gmail.com';
export const LINKEDIN = 'https://www.linkedin.com/in/mitmakwana/';
export const GITHUB = 'https://github.com/MitMakwana13';
export const RESUME = '/Mit_Makwana_Resume.pdf';
// The canonical address of the site, used for SEO tags, the sitemap and structured data.
export const SITE = 'https://mit-portfolio-nu.vercel.app';
export const CARE_CASE_STUDY = 'https://claude.ai/artifact/3MNnFeMoxJAxdqRyGx3fE1';

export type Work = {
  name: string;
  kind: string;
  field: string;
  note: string;
  href: string;
  linkLabel: string;
  image?: string;
  dark?: boolean;
  team?: boolean;
  slug?: string;
};

export const risoClass = (w: Pick<Work, 'dark'>) => (w.dark ? 'riso-img-dark' : 'riso-img');

export const work: Work[] = [
  {
    name: '99 Care OS',
    kind: 'Operations platform',
    field: 'Home care, India',
    note: 'Clients, 116 caregivers, deposits, billing and WhatsApp in one system. Live for six months.',
    href: '/work/99-care',
    linkLabel: 'Read the case study',
    image: '/work/99care.jpg',
    slug: '99-care',
  },
  {
    name: 'AEGISOPS',
    kind: 'MSc AI research',
    field: 'Site reliability',
    note: 'A recovery co-pilot that tests a fix in a sandbox and waits for a person before anything risky. Simulation results.',
    href: '/work/aegisops',
    linkLabel: 'Read the case study',
    team: true,
    slug: 'aegisops',
  },
  {
    name: 'ARC Diamond Jewelry',
    kind: 'Website',
    field: 'Lab-grown diamonds',
    note: 'A luxury catalogue with a personal inquiry flow for each piece. Next.js.',
    href: '/work/arc',
    linkLabel: 'Read the case study',
    image: '/work/arc-diamond.jpg',
    dark: true,
    slug: 'arc',
  },
  {
    name: 'CloudLynk',
    kind: 'Android app',
    field: 'Cloud storage and video',
    note: 'Private drive with quota reservation, Play subscriptions and signed video playback on Expo and Supabase.',
    href: '/work/cloudlynk',
    linkLabel: 'Read the case study',
    team: true,
    slug: 'cloudlynk',
  },
  {
    name: 'Shivam Caterers',
    kind: 'Website',
    field: 'Weddings and events since 1998',
    note: 'Jain and Swaminarayan menus, 850+ dishes, and quote requests straight to WhatsApp.',
    href: 'https://shivamcaterers.in/',
    linkLabel: 'shivamcaterers.in',
    image: '/work/shivam-caterers.jpg',
  },
  {
    name: 'Radha Rani Gemstone',
    kind: 'Website',
    field: 'Certified gemstones',
    note: 'Natural gemstones and bespoke fine jewelry, built to earn trust before the first conversation.',
    href: 'https://www.radharanigemstone.com/',
    linkLabel: 'radharanigemstone.com',
    image: '/work/radha-rani.jpg',
  },
  {
    name: 'GXM International',
    kind: 'Website',
    field: 'Chemical export',
    note: 'Product specs, quality documents and quote requests for overseas buyers of acids, salts and sulphates.',
    href: 'https://aurex-global-preview.vercel.app/',
    linkLabel: 'Preview site',
    image: '/work/gxm.jpg',
  },
  {
    name: 'Gama Chemical',
    kind: 'Website',
    field: 'Pharma and industrial chemicals',
    note: 'A 35-product catalogue in seven families, from lasamide to textile auxiliaries, with a 3D molecule to turn and an enquiry on every product.',
    href: 'https://www.gamachemical.in/',
    linkLabel: 'gamachemical.in',
    image: '/work/gama-chemical.jpg',
    dark: true,
  },
  {
    name: 'Shivam Garments',
    kind: 'Website',
    field: 'Wholesale fashion',
    note: "Today's stock of dresses and kurtis. Buyers tap any design to ask about it on WhatsApp.",
    href: 'https://shivamgarments-surat.vercel.app/',
    linkLabel: 'shivamgarments-surat.vercel.app',
    image: '/work/shivam-garments.jpg',
  },
  {
    name: 'Polaris Designs',
    kind: 'Website',
    field: 'Branding studio',
    note: 'Portfolio site for a global branding and design studio, built in WordPress.',
    href: 'https://polarisdesigns.in/',
    linkLabel: 'polarisdesigns.in',
    image: '/work/polaris.jpg',
  },
  {
    name: 'Gujarati Community',
    kind: 'Platform',
    field: 'Diaspora network',
    note: 'Profiles, posts, events and moderation. Next.js for search, Supabase for auth and live content.',
    href: GITHUB,
    linkLabel: 'View on GitHub',
  },
];

export const principles = [
  {
    title: 'Price it first',
    body: 'Every feature gets a cost before it gets code. At 99 Care an AI voice agent cost more per minute than it saved, so I switched it off. WhatsApp handles intake now.',
  },
  {
    title: 'People keep the keys',
    body: 'Risky actions wait for a person. AEGISOPS tests a fix in a sandbox, runs it past a deterministic safety engine, then asks before it touches anything.',
  },
  {
    title: 'Report what happened',
    body: 'Production numbers come straight from the database. Simulation results are labelled as simulation, even when the real number is less exciting.',
  },
  {
    title: 'Go where people already are',
    body: 'Staff and families at 99 Care lived on WhatsApp, so the system went there instead of asking anyone to learn a new app.',
  },
];

export const log = [
  { when: '2026 – now', what: 'Freelance AI and full-stack developer', where: 'India, remote', detail: '99 Care OS and seven client websites.' },
  { when: 'Aug 2025 – now', what: 'MSc Artificial Intelligence', where: 'AURO University', detail: 'Deep learning, NLP, computer vision, AI ethics.' },
  { when: 'Jan – Apr 2025', what: 'AI and ML intern', where: 'Peanut Square LLP', detail: 'ML models and NLP pipelines in production web apps. Cut manual processing by about 60%.' },
  { when: '2022 – 2025', what: 'BSc Information Technology', where: 'AURO University', detail: 'Software development, algorithms, databases.' },
  { when: 'Jan – Jun 2024', what: 'Generative AI intern', where: 'YBAISolution and DataYB', detail: 'GANs, LLM pipelines and RAG with source citation.' },
];

export const toolkit = [
  { group: 'AI and ML', items: ['Python', 'PyTorch', 'TensorFlow', 'Transformers', 'scikit-learn', 'OpenCV', 'PPO and DQN'] },
  { group: 'Agents and RAG', items: ['LangGraph', 'LangChain', 'Claude API', 'OpenAI', 'pgvector'] },
  { group: 'Product', items: ['React', 'Next.js', 'TypeScript', 'Node.js', 'FastAPI', 'Expo'] },
  { group: 'Data and cloud', items: ['Postgres', 'Supabase', 'MongoDB', 'Docker', 'Vercel', 'Cloudflare'] },
  { group: 'Automation', items: ['WhatsApp APIs', 'n8n', 'CRM automation', 'Claude Code'] },
];

export const certificates = [
  { name: 'AI and Machine Learning, Advanced', by: 'IBM', when: 'Jun 2025' },
  { name: 'Generative AI Mastery and Internship', by: 'DataYB and YBAISolution', when: '2024' },
  { name: 'AI and ML Internship', by: 'Peanut Square Technologies', when: '2025' },
];

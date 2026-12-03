// Case studies. Facts come from Mit's resume, the earlier portfolio case studies
// and the 99 Care write-up (99care-case-study.md). The ARC page describes only
// what the live site (arcdiamondjewelry.com) shows. Nothing here is estimated
// unless it says so.
import { CARE_CASE_STUDY } from './data';

export type Figure = { value: string; label: string; note?: string };

export type Case = {
  slug: string;
  name: string;
  kind: string;
  field: string;
  lede: string;
  meta: [string, string][];
  image?: string;
  imageCaption?: string;
  // What the screenshot shows, for screen readers. Written per case: a website is not always the whole project.
  imageAlt?: string;
  dark?: boolean;
  cover: { line: string; shape: 'circle' | 'arch' | 'diamond' };
  problem: string[];
  flow: { title: string; caption: string; steps: { name: string; detail: string }[] };
  built: { title: string; body: string }[];
  decision: { title: string; body: string }[];
  figures: { source: string; items: Figure[] } | null;
  status?: string;
  quote?: { text: string; by: string };
  learned?: string[];
  next?: string[];
  stack: string[];
  links: { label: string; href: string }[];
};

export const cases: Case[] = [
  {
    slug: '99-care',
    name: '99 Care OS',
    kind: 'Operations platform',
    field: 'Home care, Surat',
    lede: 'A home-care agency ran on WhatsApp chats, notebooks and memory. I built the one system that now follows each client from the first message to the monthly bill.',
    meta: [
      ['Client', '99 Care, Surat'],
      ['Role', 'Solo, from design to deployment'],
      ['When', 'March to November 2026'],
      ['Status', 'Billing runs on it since May 2026'],
    ],
    image: '/work/99care.jpg',
    imageCaption: 'The public website with booking. The office side runs behind a login.',
    imageAlt: '99 Care’s public website with booking. The office side of the system runs behind a login.',
    cover: { line: 'From first message to monthly bill', shape: 'circle' },
    problem: [
      'Inquiries got lost. The same questions about service, shift, language and area were asked by hand again and again, and leads went cold when staff were busy.',
      'Matching caregivers was guesswork. Finding someone with the right skills, language and location meant phoning around.',
      'Attendance was hard to trust. Caregivers work inside clients’ homes, so nobody could easily confirm who showed up and for how long.',
      'Billing was slow. Invoices were worked out by hand from attendance, and deposits and overdue payments lived in someone’s head.',
    ],
    flow: {
      title: 'Every client moves through the same stages',
      caption: 'The database blocks skipped stages, and each stage sends its own WhatsApp message.',
      steps: [
        { name: 'New lead', detail: 'A family messages the agency’s number. The intake bot asks the right questions for that service.' },
        { name: 'Quote sent', detail: 'The quote goes out on WhatsApp on its own.' },
        { name: 'Form submitted', detail: 'The family fills in a WhatsApp form.' },
        { name: 'Staff confirmed', detail: 'Staff see the top five caregivers ranked by skill, language, gender and area, and assign one in a click.' },
        { name: 'Deposit', detail: 'A deposit invoice is sent and the payment is recorded.' },
        { name: 'Active', detail: 'Caregivers send START and END on WhatsApp. A live board shows who is on duty.' },
        { name: 'Monthly bill', detail: 'The invoice is built from the days actually worked. One button opens WhatsApp with the reminder written.' },
      ],
    },
    built: [
      { title: 'WhatsApp intake bot', body: 'Understands numbers, partial words and Hindi, and asks again instead of breaking when it doesn’t understand.' },
      { title: 'Lead scoring and matching', body: 'Each lead gets a 0 to 100 score by city, urgency and shift. Caregivers are ranked for it automatically.' },
      { title: 'Attendance over WhatsApp', body: 'START and END, or शुरू and खत्म. Hours are logged without an app to install.' },
      { title: 'Billing from attendance', body: 'Monthly invoices are built from the days actually worked. One button opens WhatsApp with the payment reminder written.' },
      { title: 'Back office', body: 'Payslips, ID cards with QR codes, worker allocation, a client directory and a public website with booking.' },
      { title: 'AI voice agent, switched off', body: 'It answered calls and created leads from transcripts. 99 Care turned it off because the per-minute cost was too high. WhatsApp does intake now.' },
    ],
    decision: [
      { title: 'Put the rules in the database', body: 'Postgres triggers enforce every stage change, with checks for duplicate messages, so the automation stays safe when a webhook fires twice or someone clicks the wrong button.' },
      { title: 'Price it before building it', body: 'The voice agent worked, but it cost more per minute than a small agency could carry. Now I estimate the running cost per client before I build a feature, not after.' },
    ],
    figures: {
      source: 'From the production database, except the one marked estimate',
      items: [
        { value: '91', label: 'invoices for 38 clients, May to October 2026' },
        { value: '₹3.45L', label: 'in deposits across 23 payments' },
        { value: '116', label: 'caregiver profiles' },
        { value: '26', label: 'active home-care clients' },
        { value: '401', label: 'WhatsApp messages handled, June to November' },
        { value: '~4.5h', label: 'billing work saved a month', note: 'Estimate: about 20 minutes per invoice by hand, 2 in the system, around 15 invoices a month.' },
      ],
    },
    quote: { text: 'Since we moved our billing to this software, monthly invoices are quick and every deposit is on record.', by: 'Owner, 99 Care' },
    learned: [
      'Build for how people already work. Staff and families lived in WhatsApp, so the system went there.',
      'Real users don’t type the menu options. Handling numbers, typos and Hindi mattered more than any AI feature.',
      'Shipping a real business system means auth, roles, data deletion requests, credential rotation and handover docs, not just screens.',
    ],
    next: [
      'Every caregiver checking in on WhatsApp and every new inquiry going through the bot, then measuring reply time and hours saved.',
      'GPS or QR check-in, so attendance is verified rather than self-reported.',
      'Payment links inside invoices, so deposits collect themselves.',
      'A template other home-care agencies can run. It is already quoted as a product at ₹60,000 per deployment.',
    ],
    stack: ['React', 'TypeScript', 'Vite', 'Supabase', 'Postgres', 'Edge Functions', 'Realtime', 'Twilio', 'Meta WhatsApp Flows', 'Node', 'Resend', 'Vercel', 'Claude Code'],
    links: [{ label: 'Read the full write-up', href: CARE_CASE_STUDY }],
  },
  {
    slug: 'aegisops',
    name: 'AEGISOPS',
    kind: 'MSc AI research',
    field: 'Site reliability',
    lede: 'A recovery co-pilot for production incidents. It tests every fix in a sandbox, runs it past a deterministic safety engine, and waits for a person before anything risky.',
    meta: [
      ['Context', 'MSc Artificial Intelligence, AURO University'],
      ['Role', 'Co-built with a teammate'],
      ['Results', 'Simulation and public data, not production'],
    ],
    cover: { line: 'People keep the keys', shape: 'arch' },
    problem: [
      'Automated incident recovery is risky. An agent that acts on its own can make an outage worse.',
      'The question was how far learned recovery can go while people keep control of every risky action.',
    ],
    flow: {
      title: 'From alert to an approved fix',
      caption: 'A fix is proposed from a runbook and a learned policy. Nothing risky runs without a person saying yes.',
      steps: [
        { name: 'Detect', detail: 'An incident is detected.' },
        { name: 'Diagnose', detail: 'Likely root causes are ranked.' },
        { name: 'Propose', detail: 'A fix comes from the runbook and a learned recovery policy.' },
        { name: 'Sandbox', detail: 'The fix is tried in a sandbox first.' },
        { name: 'Safety engine', detail: 'A deterministic engine checks it against hard rules.' },
        { name: 'Human approval', detail: 'Anything risky waits for a person.' },
      ],
    },
    built: [
      { title: 'Learned recovery', body: 'Recovery policies trained with PPO and DQN, constrained for safety.' },
      { title: 'Agent workflow', body: 'Detection, diagnosis and proposals orchestrated with LangGraph.' },
      { title: 'Safety engine', body: 'Deterministic checks between any proposed fix and the system it would touch.' },
      { title: 'Service and interface', body: 'A FastAPI service and a React front end, packaged with Docker.' },
    ],
    decision: [
      { title: 'Ten typed tools, nothing else', body: 'Agents can only act through 10 typed tools with strict schemas. No shell, no network access.' },
      { title: 'Freeze the tests first', body: 'Every evaluation set was frozen before the methods were built, and each was evaluated once.' },
    ],
    figures: {
      source: 'Simulation results',
      items: [
        { value: '94%', label: 'of 100 holdout incidents recovered by safety-constrained PPO', note: 'The runbook recovered 92%. On par, not better.' },
        { value: '75.6%', label: 'root cause ranked first, across 250 external cases' },
      ],
    },
    stack: ['Python', 'LangGraph', 'PPO', 'DQN', 'FastAPI', 'React', 'Docker'],
    links: [{ label: 'View on GitHub', href: 'https://github.com/captainpunit/AEGISOPS' }],
  },
  {
    slug: 'arc',
    name: 'ARC Diamond Jewelry',
    kind: 'Website',
    field: 'Lab-grown diamond jewelry',
    lede: 'A catalogue for lab-grown diamond jewelry made to order. I designed and built it so a buyer can turn the stone, read the proof and ask about one exact piece.',
    meta: [
      ['Client', 'ARC Diamond Jewelry'],
      ['Role', 'Design and build, end to end'],
      ['Platform', 'Next.js'],
      ['Status', 'Live at arcdiamondjewelry.com'],
    ],
    image: '/work/arc-diamond.jpg',
    imageCaption: 'The home page: a round brilliant over “Light, grown.”',
    imageAlt: 'The ARC Diamond Jewelry home page: a round brilliant diamond over the words “Light, grown.”',
    dark: true,
    cover: { line: 'Cut for light', shape: 'diamond' },
    problem: [
      'ARC makes lab-grown diamond jewelry to order: rings, earrings, necklaces, bracelets and bangles in 14K or 18K gold, for buyers and for other brands.',
      'A piece like that is chosen, not dropped in a cart. Metal, gold colour and size all change it, and a lab-grown stone needs explaining before the price makes sense.',
    ],
    flow: {
      title: 'From a stone to an inquiry',
      caption: 'The path a buyer takes through the site.',
      steps: [
        { name: 'The standard', detail: 'Up front: lab-grown, IGI certified above 1 ct, and an SGL jewelry report with every piece.' },
        { name: 'Ten shapes', detail: 'Round to heart, one standard for all ten.' },
        { name: 'Recut a diamond', detail: 'Turn the stone, change its cut and watch the light come and go. It is drawn live, not filmed.' },
        { name: 'Collections', detail: 'Rings, earrings, necklaces, bracelets and bangles: 23 pieces, filtered by shape.' },
        { name: 'The piece', detail: 'Drag it, or use the arrow keys, to turn it. Rings and earrings let you pick 14K or 18K and white, yellow or rose gold; rings take a size too.' },
        { name: 'Inquire', detail: 'The form already knows the piece. Metal and size are optional, and “not sure” is welcome.' },
        { name: 'A reply', detail: 'ARC uses the details only to reply to that inquiry.' },
      ],
    },
    built: [
      { title: 'The catalogue', body: 'Four collections and 23 pieces. Rings and earrings show a price and the gold to choose. Necklaces, bracelets and bangles are made to order, with a request button where a price would be.' },
      { title: 'The stone, drawn live', body: 'A diamond you can turn and recut, rendered in the browser. On each product page the piece turns with a drag or the arrow keys.' },
      { title: 'Inquiry, not checkout', body: 'Every piece ends in a personal inquiry that arrives with the piece named. A separate trade form asks jewelers, retailers and designers for company, business type and country.' },
      { title: 'Proof pages', body: 'Diamond education sets lab-grown and mined stones side by side. Certifications explains an IGI report line by line, and what comes with an ARC piece.' },
    ],
    decision: [
      { title: 'No cart', body: 'Each piece is made to order, so the site opens a conversation instead of a checkout. The inquiry carries the piece and the page it came from.' },
      { title: 'Show the light, don’t film it', body: 'A diamond is judged by how it returns light. Letting people change the cut and watch it happen explains cut better than a paragraph can.' },
      { title: 'Proof on every piece', body: 'The certification line sits on every product page, right beside the piece, not in a policy page nobody opens.' },
    ],
    figures: null,
    status: 'Live at arcdiamondjewelry.com. No traffic or inquiry numbers are published here.',
    stack: ['Next.js', 'React', 'WebGL'],
    links: [{ label: 'arcdiamondjewelry.com', href: 'https://www.arcdiamondjewelry.com/' }],
  },
  {
    slug: 'cloudlynk',
    name: 'CloudLynk',
    kind: 'Android app',
    field: 'Cloud storage and video',
    lede: 'Private cloud storage and paid video channels in one Android app, with a backend that decides who can see what.',
    meta: [
      ['Platform', 'Android, Expo and Supabase'],
      ['Role', 'Co-built with a teammate'],
      ['Status', 'Backend bound to live mobile screens'],
    ],
    cover: { line: 'One rule for who sees what', shape: 'diamond' },
    problem: [
      'The product needed private file storage with quotas, paid video channels, Play subscriptions and ad attribution, all in one Android app.',
      'All of it needed a backend that enforces who can see what, not checks scattered across screens.',
    ],
    flow: {
      title: 'What the backend enforces',
      caption: 'Built in Supabase, bound to the Expo app’s screens.',
      steps: [
        { name: 'Profiles', detail: 'Accounts and profiles.' },
        { name: 'Channels', detail: 'Subscription video channels.' },
        { name: 'Access rule', detail: 'One shared policy for who can see what.' },
        { name: 'Private drive', detail: 'Quota reserved before upload, cleaned up after.' },
        { name: 'Subscriptions', detail: 'Play purchases verified on the server.' },
        { name: 'Signed playback', detail: 'Video plays through signed URLs.' },
        { name: 'Push and erasure', detail: 'Push notifications, and account erasure on request.' },
      ],
    },
    built: [
      { title: 'The app', body: 'Expo and React Native in TypeScript.' },
      { title: 'The backend', body: 'Supabase profiles, channels and storage, with one access rule.' },
      { title: 'Video', body: 'Cloudflare Stream with signed playback.' },
      { title: 'Growth', body: 'Play subscription checks and Meta SDK attribution.' },
    ],
    decision: [
      { title: 'One access policy on the server', body: 'Every screen asks the same rule, so there is nothing to forget on a new screen.' },
      { title: 'Reserve space before the upload', body: 'Quota is reserved first, so a failed upload can’t leak storage.' },
    ],
    figures: null,
    status: 'Backend features are implemented and bound to live mobile screens. The production release and provider checks come next.',
    stack: ['Expo', 'React Native', 'TypeScript', 'Supabase', 'Cloudflare Stream', 'Meta SDK'],
    links: [{ label: 'View on GitHub', href: 'https://github.com/captainpunit/CloudLynk_App' }],
  },
];

export const caseBySlug = (slug: string) => cases.find((c) => c.slug === slug);

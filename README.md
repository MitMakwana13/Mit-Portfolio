# Mit Makwana — Portfolio

> **Live URL:** [mit-portfolio-nu.vercel.app](https://mit-portfolio-nu.vercel.app/)

## Positioning

AI engineer on the path to Chief AI Officer. I build AI and software that pays for itself, and switch AI off where it doesn't: a home-care agency has run on my system for six months, and six client websites are live.

## Design

A two-ink risograph zine: riso blue (#3049E0) and fluorescent pink (#FF4FA3) on paper, overprinting to violet where they meet.

- **Hero:** a live WebGL print. The name is ordered-dithered in blue; a pink ink blob follows the cursor, fast moves leave a misregistered ghost, and clicks print ink drops.
- **Type:** Bricolage Grotesque (condensed, for Mit's voice) and Pixelify Sans (for the machine's voice: receipts, logs, numbers).
- **Sections:** hero, manifesto with ink-slab line reveal, 99 Care "receipt" that prints as you scroll, work index with riso-filtered hover previews, stacked principle sheets, log and toolkit, contact with draggable stickers.
- Desktop first, fully responsive, respects reduced motion.

## Tech Stack

- **Frontend:** React 19 + TypeScript, Vite 8, Tailwind CSS 4
- **Motion:** GSAP + ScrollTrigger, Lenis smooth scroll, raw WebGL for the hero
- **Fonts:** self-hosted via Fontsource (no third-party font requests)
- **Deploy:** Vercel (free tier, CI/CD via `main` branch)
- **Cost:** $0/month — fully static, no backend, no API keys

## Local Setup

```bash
git clone https://github.com/MitMakwana13/Mit-Portfolio.git
cd Mit-Portfolio
npm install
npm run dev
```

Dev server runs at `http://localhost:5173`.

## Deploy

Push to `main` → Vercel auto-deploys. No environment variables needed. No API keys. No database.

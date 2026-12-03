import { useEffect } from 'react';
import Lenis from 'lenis';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Nav, { SoundToggle } from './components/Nav';
import Hero from './components/Hero';
import Manifesto from './components/Manifesto';
import Receipt from './components/Receipt';
import WorkIndex from './components/WorkIndex';
import Principles from './components/Principles';
import Log from './components/Log';
import Answers from './components/Answers';
import OffTheClock from './components/OffTheClock';
import Contact from './components/Contact';
import RisoFilter from './components/RisoFilter';
import Seam from './components/Seam';
import Loader from './components/Loader';
import PageCover from './components/PageCover';
import InkCursor from './components/InkCursor';
import CasePage from './components/CasePage';
import NotFound from './components/NotFound';
import { caseBySlug } from './cases';
import { setLenis } from './lib/lenis';
import { introDone } from './lib/intro';
import { scrollToHash, startRouter, usePath } from './lib/router';
import { applyHead } from './lib/head';

gsap.registerPlugin(ScrollTrigger);

function Home() {
  return (
    <>
      <Hero />
      <Manifesto />
      <Receipt />
      <Seam ink="blue" />
      <WorkIndex />
      <Seam ink="blue" at="bottom" />
      <Principles />
      <OffTheClock />
      <Log />
      <Answers />
      <Seam ink="pink" over="blue" />
      <Contact />
    </>
  );
}

export default function App() {
  const path = usePath();

  // Title, description, canonical and social tags follow the page. This runs after
  // the page's own effects, so it is the last word on the head (and on document.title,
  // which the router reads aloud to screen readers a frame later).
  useEffect(() => {
    applyHead(path);
  }, [path]);

  useEffect(() => {
    const stopRouter = startRouter();
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return stopRouter;

    const lenis = new Lenis({ lerp: 0.1, wheelMultiplier: 1 });
    setLenis(lenis);
    lenis.on('scroll', ScrollTrigger.update);
    const tick = (time: number) => lenis.raf(time * 1000);
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    // Hold the page still while the loader prints it, then honour a #hash in the address.
    if (!window.__mmIntroDone) lenis.stop();
    introDone().then(() => {
      lenis.start();
      if (location.hash) requestAnimationFrame(() => scrollToHash(location.hash, true));
    });

    return () => {
      stopRouter();
      gsap.ticker.remove(tick);
      setLenis(null);
      lenis.destroy();
    };
  }, []);

  let page: React.ReactNode;
  if (path === '/') page = <Home />;
  else {
    const m = path.match(/^\/work\/([\w-]+)$/);
    const c = m ? caseBySlug(m[1]) : undefined;
    page = c ? <CasePage key={c.slug} c={c} /> : <NotFound />;
  }

  return (
    <>
      <RisoFilter />
      <Loader />
      <PageCover />
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:fixed focus:left-[max(1rem,env(safe-area-inset-left))] focus:top-[max(1rem,env(safe-area-inset-top))] focus:z-[100] focus:bg-paper focus:px-4 focus:py-2"
      >
        Skip to content
      </a>
      <Nav />
      {/* tabIndex -1: the skip link focuses main, so the next Tab starts inside the page, not the nav. */}
      <main id="main" tabIndex={-1} className="focus:shadow-none focus:outline-none">
        {page}
      </main>
      <div id="route-announcer" className="sr-only" aria-live="polite" aria-atomic="true" />
      <div className="grain" aria-hidden="true" />
      <SoundToggle />
      <InkCursor />
    </>
  );
}

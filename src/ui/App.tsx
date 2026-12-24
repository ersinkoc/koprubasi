import { useEffect, useRef, useState } from 'react';
import { COPY } from '../content';
import { Engine } from '../engine/engine';
import { set, useStore } from '../store';
import { Intro, ListingSign, ResultSign, Route, Toolbar } from './Signs';
import { WalkHud } from './WalkHud';
import { Deed } from './Deed';

export function App() {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [engine, setEngine] = useState<Engine | null>(null);
  const mode = useStore((s) => s.mode), l = useStore((s) => s.lang), ready = useStore((s) => s.ready), error = useStore((s) => s.error), moving = useStore((s) => s.moving);

  useEffect(() => {
    let dead = false;
    void (async () => {
      await Promise.race([Promise.all([600, 700, 800, 900].map((w) => document.fonts.load(`${w} 40px "Overpass Variable"`, 'SATILIK ığşİ'))), new Promise((r) => setTimeout(r, 2500))]);
      if (dead || !canvas.current) return;
      try {
        const e = new Engine(canvas.current);
        e.manual = import.meta.env.DEV && location.hash === '#manual';
        if (import.meta.env.DEV) Object.assign(window, { engine: e, store: { set } });
        await e.start();
        setEngine(e);
      } catch (err) { console.error(err); set({ error: true }); }
    })();
    return () => { dead = true; };
  }, []);
  useEffect(() => { document.documentElement.lang = l; }, [l]);

  useEffect(() => {
    if (!engine) return;
    let wheel = 0, touch = 0;
    const idx = () => Number(document.body.dataset.i ?? 0);
    const key = (e: KeyboardEvent) => {
      if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || mode !== 'tour') return;
      if (e.key === 'ArrowRight' || e.key === 'PageDown') engine.go(idx() + 1);
      if (e.key === 'ArrowLeft' || e.key === 'PageUp') engine.go(idx() - 1);
    };
    const wh = (e: WheelEvent) => {
      if (mode !== 'tour' || (e.target as HTMLElement).closest('.sign')) return;
      const now = performance.now(); if (now - wheel < 1400 || Math.abs(e.deltaY) < 12) return;
      wheel = now; engine.go(idx() + Math.sign(e.deltaY));
    };
    const ts = (e: TouchEvent) => { touch = e.touches[0]!.clientX; };
    const te = (e: TouchEvent) => { const d = e.changedTouches[0]!.clientX - touch; if (mode === 'tour' && Math.abs(d) > 90 && e.target === canvas.current) engine.go(idx() - Math.sign(d)); };
    addEventListener('keydown', key); addEventListener('wheel', wh, { passive: true }); addEventListener('touchstart', ts, { passive: true }); addEventListener('touchend', te);
    return () => { removeEventListener('keydown', key); removeEventListener('wheel', wh); removeEventListener('touchstart', ts); removeEventListener('touchend', te); };
  }, [engine, mode]);

  const c = COPY[l];
  return (
    <main data-mode={mode}>
      <canvas ref={canvas} aria-label={c.introTitle} />
      {error && <div className="center"><div className="sign yellow"><p>{c.noGl}</p></div></div>}
      {!ready && !error && <div className="center loading" role="status"><span>{c.loading}</span><i /></div>}
      {engine && <>
        <Toolbar engine={engine} />
        {mode === 'intro' && <Intro />}
        {(mode === 'tour' || mode === 'buy') && !moving && <ListingSign engine={engine} />}
        {(mode === 'tour' || mode === 'result') && <Route engine={engine} />}
        {mode === 'walk' && <WalkHud engine={engine} />}
        {mode === 'result' && <ResultSign engine={engine} />}
        {mode === 'buy' && <Deed engine={engine} />}
      </>}
    </main>
  );
}

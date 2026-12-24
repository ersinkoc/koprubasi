import { useEffect, useState } from 'react';
import { COPY } from '../content';
import type { Engine } from '../engine/engine';
import { get, set, useStore } from '../store';

type P = { engine: Engine };
export const Up = () => <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3 4.5 11.5h4.7V21h5.6v-9.5h4.7z" fill="currentColor" /></svg>;

export function Toolbar({ engine }: P) {
  const l = useStore((s) => s.lang), sound = useStore((s) => s.sound), q = useStore((s) => s.quality), c = COPY[l];
  const order = ['auto', 'low', 'high', 'ultra'] as const;
  return (
    <header>
      <button className="brand" onClick={() => { if (get().mode === 'walk' || get().mode === 'result') engine.leave(); }}>{c.brand}</button>
      <nav>
        <button onClick={() => engine.setQuality(order[(order.indexOf(q) + 1) % 4]!)}>{c.quality[q]}</button>
        <button onClick={() => { set({ sound: !sound }); engine.sfx.setOn(!sound); }}>{sound ? c.sound : c.soundOff}</button>
        <button lang={l === 'tr' ? 'en' : 'tr'} onClick={() => set({ lang: l === 'tr' ? 'en' : 'tr' })}>{c.langName}</button>
      </nav>
    </header>
  );
}

export function Intro() {
  const c = COPY[useStore((s) => s.lang)];
  return (
    <section className="intro">
      <div className="gantry">
        <div className="sign green big">
          <h1>{c.introTitle}</h1>
        </div>
        <div className="sign blue dist">
          <Up /><b>{c.introDream}</b><span>{c.introDreamD}</span>
          <Up /><b>{c.introReal}</b><span>{c.introRealD}</span>
        </div>
      </div>
      <p>{c.introText}</p>
      <button className="plate yellow" autoFocus onClick={() => set({ mode: 'tour' })}>{c.introCta}</button>
    </section>
  );
}

export function ListingSign({ engine }: P) {
  const l = useStore((s) => s.lang), i = useStore((s) => s.index), owned = useStore((s) => s.owned), c = COPY[l], b = c.bridges[i]!;
  const [open, setOpen] = useState(false), [hag, setHag] = useState(-1);
  useEffect(() => { setHag(-1); setOpen(false); }, [i]);
  const mine = owned.includes(i);
  return (
    <section className="listing" key={i}>
      <div className="sign green">
        <h2>{b.name}</h2>
        <p>{b.pitch}</p>
        {open && <dl>{b.specs.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>}
        <button className="link" aria-expanded={open} onClick={() => setOpen(!open)}>{open ? c.hide : c.details}</button>
      </div>
      <div className="tag" aria-live="polite">
        <span key={hag}>{mine ? c.owned : hag < 0 ? b.price : b.haggle[hag % b.haggle.length]}</span>
        {!mine && <button className="link" onClick={() => { setHag(hag + 1); engine.sfx.unlock(); engine.sfx.coin(); }}>{c.haggle}</button>}
      </div>
      <div className="row">
        <button className="plate white" onClick={() => engine.begin()}>{c.walk}</button>
        <button className="plate red" onClick={() => { engine.sfx.unlock(); set({ mode: 'buy' }); }}>{c.buy}</button>
      </div>
    </section>
  );
}

export function Route({ engine }: P) {
  const l = useStore((s) => s.lang), i = useStore((s) => s.index), owned = useStore((s) => s.owned), mode = useStore((s) => s.mode), c = COPY[l];
  if (mode === 'result') return null;
  return (
    <nav className="route" aria-label={c.brand} ref={() => { document.body.dataset.i = String(i); }}>
      <button className="arrow" aria-label={c.prev} onClick={() => engine.go(i - 1)}><Up /></button>
      <ol style={{ ['--i' as string]: i }}>
        {c.bridges.map((b, k) => (
          <li key={k}><button aria-current={k === i ? 'true' : undefined} data-owned={owned.includes(k) || undefined} onClick={() => engine.go(k)}><span>{b.name}</span></button></li>
        ))}
        <li className="me" aria-hidden="true" />
      </ol>
      <button className="arrow next" aria-label={c.next} onClick={() => engine.go(i + 1)}><Up /></button>
    </nav>
  );
}

export function ResultSign({ engine }: P) {
  const l = useStore((s) => s.lang), i = useStore((s) => s.index), o = useStore((s) => s.outcome), c = COPY[l], r = c.bridges[i]!.results;
  const [t, p] = r[o ?? 'win'] ?? r.fall ?? r.win ?? ['', ''];
  return (
    <section className="center result">
      <div className="sign yellow" role="status">
        <h2>{t}</h2>
        <p>{p}</p>
        <div className="row">
          <button className="plate black" autoFocus onClick={() => { engine.leave(); engine.go(i + 1); }}>{c.nextBridge}</button>
          <button className="plate white" onClick={() => engine.begin()}>{c.again}</button>
          <button className="plate red" onClick={() => { engine.leave(); set({ mode: 'buy' }); }}>{c.buyAnyway}</button>
        </div>
      </div>
    </section>
  );
}

import { useEffect, useRef, useState } from 'react';
import { COPY } from '../content';
import type { Engine } from '../engine/engine';
import { useStore } from '../store';

const TOUCH = matchMedia('(pointer: coarse)').matches;

export function WalkHud({ engine }: { engine: Engine }) {
  const l = useStore((s) => s.lang), i = useStore((s) => s.index), hud = useStore((s) => s.hud), toast = useStore((s) => s.toast), prog = useStore((s) => s.progress), c = COPY[l], b = c.bridges[i]!;
  const [help, setHelp] = useState(true), [shown, setShown] = useState<typeof toast>(null);
  const held = useRef(new Set<string>());
  const lean = i === 2;

  useEffect(() => {
    const h = held.current, inp = engine.input;
    const sync = () => { inp.forward = h.has('KeyW') || h.has('ArrowUp'); inp.lean = (h.has('KeyD') || h.has('ArrowRight') ? 1 : 0) - (h.has('KeyA') || h.has('ArrowLeft') ? 1 : 0); };
    const dn = (e: KeyboardEvent) => {
      if (e.code === 'Escape') { engine.leave(); return; }
      if (e.code === 'Space') { e.preventDefault(); if (!e.repeat) inp.jump = true; }
      if (e.code.startsWith('Arrow')) e.preventDefault();
      h.add(e.code); sync();
      if (inp.forward) setHelp(false);
    };
    const up = (e: KeyboardEvent) => { h.delete(e.code); sync(); };
    const blur = () => { h.clear(); sync(); };
    (document.activeElement as HTMLElement | null)?.blur();
    addEventListener('keydown', dn); addEventListener('keyup', up); addEventListener('blur', blur);
    return () => { removeEventListener('keydown', dn); removeEventListener('keyup', up); removeEventListener('blur', blur); inp.forward = false; inp.lean = 0; };
  }, [engine]);
  useEffect(() => { if (!toast) return; setShown(toast); const t = setTimeout(() => setShown(null), 2900); return () => clearTimeout(t); }, [toast]);

  const hold = (f: (v: boolean) => void) => ({
    onPointerDown: (e: React.PointerEvent) => { e.currentTarget.setPointerCapture(e.pointerId); f(true); }, onPointerUp: () => f(false), onPointerCancel: () => f(false), onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  });
  return (
    <div className="hud">
      <div className="hudtop">
        <div className="sign green meter">
          <div className="lane"><i style={{ left: `${prog * 100}%` }} /></div>
          <b>{c.introDream}</b>
        </div>
        {hud && <div className={`sign ${hud.danger ? 'redsign' : 'blue'} stat`}>
          <span>{c.hud[hud.label]}</span>
          {hud.balance === undefined ? <b>{hud.value}</b> : <div className="bal"><i style={{ left: `${50 + hud.balance * 48}%` }} /></div>}
        </div>}
      </div>
      {shown && <div className="toast sign yellow" key={shown.id} role="status">{c.toasts[shown.key]}</div>}
      {help && !shown && <div className="help"><b>{b.hint}</b><span>{TOUCH ? c.keysTouch : lean ? c.keysLean : c.keys}</span></div>}
      <button className="plate white exit" onClick={() => engine.leave()}>{c.exit}</button>
      {TOUCH && <div className="pads">
        <button className="pad" {...hold((v) => { engine.input.forward = v; if (v) setHelp(false); })}>{c.go}</button>
        {lean ? <div><button className="pad" aria-label="sol / left" {...hold((v) => { engine.input.lean = v ? -1 : 0; })}>◀</button><button className="pad" aria-label="sağ / right" {...hold((v) => { engine.input.lean = v ? 1 : 0; })}>▶</button></div>
          : <button className="pad" {...hold((v) => { if (v) engine.input.jump = true; })}>{c.jump}</button>}
      </div>}
    </div>
  );
}

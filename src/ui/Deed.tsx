import { useEffect, useRef, useState } from 'react';
import { COPY } from '../content';
import type { Engine } from '../engine/engine';
import { FONT, fitText } from '../engine/build';
import { get, set, useStore } from '../store';

function wrap(c: CanvasRenderingContext2D, s: string, x: number, y: number, w: number, lh: number, max: number): number {
  const out: string[] = []; let cur = '';
  for (const word of s.split(/\s+/)) { const t = cur ? `${cur} ${word}` : word; if (c.measureText(t).width > w && cur) { out.push(cur); cur = word; } else cur = t; }
  out.push(cur);
  const ls = out.slice(0, max); if (out.length > max) ls[max - 1] += '…';
  ls.forEach((q, i) => c.fillText(q, x, y + i * lh, w));
  return y + ls.length * lh;
}

export function Deed({ engine }: { engine: Engine }) {
  const l = useStore((s) => s.lang), i = useStore((s) => s.index), c = COPY[l], b = c.bridges[i]!;
  const [name, setName] = useState(''), [prompt, setPrompt] = useState(''), [signed, setSigned] = useState(false);
  const shot = useRef<HTMLCanvasElement | null>(null), out = useRef<HTMLCanvasElement>(null), dlg = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    dlg.current?.showModal();
    // sonuç ekranından gelindiyse kamera ilana dönsün, fotoğraf öyle çekilsin
    const grab = () => {
      const s = engine.snapshot(), k = document.createElement('canvas'); k.width = 1500; k.height = 640;
      const r = Math.max(1500 / s.width, 640 / s.height), w = s.width * r, h = s.height * r, x = k.getContext('2d')!;
      x.imageSmoothingQuality = 'high'; x.drawImage(s, (1500 - w) * 0.85, (640 - h) / 2, w, h); shot.current = k;
    };
    grab();
    const t = setTimeout(grab, 700);
    return () => clearTimeout(t);
  }, [engine]);

  useEffect(() => {
    if (!signed || !out.current || !shot.current) return;
    const k = out.current, x = k.getContext('2d')!, W = 1600, H = 1130;
    k.width = W; k.height = H;
    x.fillStyle = '#00693e'; x.fillRect(0, 0, W, H);
    x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath(); x.roundRect(24, 24, W - 48, H - 48, 34); x.stroke();
    x.save(); x.beginPath(); x.roundRect(50, 50, 1500, 560, 18); x.clip(); x.drawImage(shot.current, 50, 10); x.restore();
    x.fillStyle = '#fff'; x.textBaseline = 'alphabetic'; x.textAlign = 'left';
    fitText(x, c.deedHead, 84, 716, 560, 84);
    fitText(x, b.name, 84, 768, 760, 40, 700);
    const lab = (t: string, v: string, px: number, py: number, w: number, lines = 1) => { x.font = `600 24px ${FONT}`; x.globalAlpha = 0.8; x.fillText(t, px, py); x.globalAlpha = 1; x.font = `800 36px ${FONT}`; wrap(x, v, px, py + 42, w, 41, lines); };
    lab(c.deedOwner, name.trim() || c.namePh, 84, 836, 470); lab(c.deedPrice, b.price, 600, 836, 420);
    lab(c.deedPrompt, `“${prompt.trim() || c.promptPh}”`, 84, 936, 940, 2);
    x.fillStyle = '#ffcc00'; x.beginPath(); x.roundRect(1090, 652, 446, 344, 16); x.fill();
    x.fillStyle = '#14161a'; x.font = `600 24px ${FONT}`; x.fillText(c.deedDate, 1118, 694); x.fillText(c.deedNo, 1340, 694);
    x.font = `800 28px ${FONT}`; x.fillText(new Date().toLocaleDateString(l === 'tr' ? 'tr-TR' : 'en-GB'), 1118, 728); x.fillText(`404 / ${i + 1}`, 1340, 728);
    x.font = `600 27px ${FONT}`; wrap(x, c.deedNote, 1118, 784, 392, 36, 6);
    x.fillStyle = '#fff'; x.font = `600 22px ${FONT}`; x.globalAlpha = 0.85; x.fillText(c.deedFoot, 84, 1074); x.globalAlpha = 1;
    x.save(); x.translate(1330, 560); x.rotate(-0.13); x.fillStyle = '#d3121b'; x.beginPath(); x.roundRect(-210, -62, 420, 124, 14); x.fill(); x.strokeStyle = '#fff'; x.lineWidth = 6; x.beginPath(); x.roundRect(-198, -50, 396, 100, 8); x.stroke();
    x.fillStyle = '#fff'; x.textAlign = 'center'; x.textBaseline = 'middle'; fitText(x, c.deedStamp, 0, 8, 360, 86); x.restore();
  }, [signed, c, b, i, l, name, prompt]);

  const close = () => set({ mode: 'tour' });
  return (
    <dialog ref={dlg} className="deed" onClose={close} onClick={(e) => { if (e.target === dlg.current) dlg.current?.close(); }}>
      {!signed ? (
        <form className="sign green" onSubmit={(e) => { e.preventDefault(); setSigned(true); engine.sfx.win(); if (!get().owned.includes(i)) set({ owned: [...get().owned, i] }); }}>
          <h2>{c.deedTitle}</h2>
          <p>{c.deedIntro}</p>
          <label>{c.yourName}<input value={name} maxLength={40} placeholder={c.namePh} onChange={(e) => setName(e.target.value)} autoFocus /></label>
          <label>{c.yourPrompt}<textarea rows={2} value={prompt} maxLength={120} placeholder={c.promptPh} onChange={(e) => setPrompt(e.target.value)} /></label>
          <div className="row"><button className="plate red">{c.sign}</button><button type="button" className="plate white" onClick={() => dlg.current?.close()}>{c.close}</button></div>
        </form>
      ) : (
        <div className="done">
          <canvas ref={out} role="img" aria-label={`${c.deedHead}: ${b.name}`} />
          <div className="row">
            <button className="plate yellow" onClick={() => out.current?.toBlob((q) => { if (!q) return; const a = document.createElement('a'); a.href = URL.createObjectURL(q); a.download = `kopru-tapusu-${i + 1}.png`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 4000); })}>{c.download}</button>
            <a className="plate black" target="_blank" rel="noreferrer" href={`https://x.com/intent/post?text=${encodeURIComponent(c.shareText(b.name))}`}>{c.share}</a>
            <button className="plate white" onClick={() => dlg.current?.close()}>{c.close}</button>
          </div>
        </div>
      )}
    </dialog>
  );
}

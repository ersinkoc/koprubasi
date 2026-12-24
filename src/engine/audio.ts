/** Ses dosyası yok: rüzgar, adımlar ve efektler WebAudio ile üretiliyor. */
export class Sfx {
  private ctx: AudioContext | null = null;
  private out!: GainNode;
  private wind!: BiquadFilterNode;
  private windG!: GainNode;
  private noise!: AudioBuffer;
  private on = true;
  private chord = 0;

  unlock(): void {
    if (this.ctx) { void this.ctx.resume(); return; }
    try { this.ctx = new AudioContext(); } catch { return; }
    const c = this.ctx;
    this.out = c.createGain(); this.out.gain.value = this.on ? 0.8 : 0;
    const comp = c.createDynamicsCompressor();
    this.out.connect(comp).connect(c.destination);
    this.noise = c.createBuffer(1, c.sampleRate * 3, c.sampleRate);
    const d = this.noise.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const s = c.createBufferSource(); s.buffer = this.noise; s.loop = true;
    this.wind = c.createBiquadFilter(); this.wind.type = 'bandpass'; this.wind.frequency.value = 320; this.wind.Q.value = 0.7;
    this.windG = c.createGain(); this.windG.gain.value = 0.07;
    s.connect(this.wind).connect(this.windG).connect(this.out); s.start();
    const lfo = c.createOscillator(), lg = c.createGain(); lfo.frequency.value = 0.11; lg.gain.value = 130;
    lfo.connect(lg).connect(this.wind.frequency); lfo.start();
    this.pad();
  }
  setOn(v: boolean): void { this.on = v; if (this.ctx) this.out.gain.setTargetAtTime(v ? 0.8 : 0, this.ctx.currentTime, 0.08); }
  setWind(v: number): void { if (this.ctx) this.windG.gain.setTargetAtTime(0.05 + v * 0.3, this.ctx.currentTime, 0.2); }

  private pad = (): void => {
    const c = this.ctx!;
    if (this.on && c.state === 'running') {
      const ch = [[110, 164.8, 220, 277.2], [92.5, 138.6, 220, 277.2], [73.4, 146.8, 220, 293.7], [82.4, 164.8, 207.7, 246.9]][this.chord++ % 4]!;
      ch.forEach((f, i) => {
        const o = c.createOscillator(), g = c.createGain(), l = c.createBiquadFilter(), t = c.currentTime;
        o.type = i ? 'triangle' : 'sine'; o.frequency.value = f; o.detune.value = (i - 1.5) * 5;
        l.type = 'lowpass'; l.frequency.value = 700;
        g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(0.028, t + 3); g.gain.linearRampToValueAtTime(0, t + 9.5);
        o.connect(l).connect(g).connect(this.out); o.start(t); o.stop(t + 9.6);
      });
    }
    setTimeout(this.pad, 7000);
  };
  private hit(freq: number, q: number, dur: number, vol: number, type: BiquadFilterType = 'bandpass'): void {
    const c = this.ctx; if (!c) return;
    const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
    s.buffer = this.noise; f.type = type; f.frequency.value = freq; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(this.out); s.start(t, Math.random() * 2, dur);
  }
  private tone(f0: number, f1: number, dur: number, vol: number, type: OscillatorType = 'sine', at = 0): void {
    const c = this.ctx; if (!c) return;
    const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + at;
    o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + 0.008); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(this.out); o.start(t); o.stop(t + dur + 0.02);
  }
  step(kind: 'wood' | 'stone' | 'glass'): void {
    if (kind === 'wood') { this.hit(420 + Math.random() * 160, 3, 0.09, 0.5); this.tone(150, 80, 0.07, 0.12); }
    else if (kind === 'stone') this.hit(1500 + Math.random() * 500, 1.4, 0.05, 0.22);
    else this.tone(880 + Math.floor(Math.random() * 4) * 220, 800, 0.16, 0.05, 'triangle');
  }
  jump(): void { this.tone(210, 460, 0.18, 0.12, 'triangle'); }
  crack(): void { this.hit(900, 1, 0.16, 0.7); this.hit(240, 2, 0.3, 0.6); }
  coin(): void { this.tone(988, 988, 0.07, 0.1, 'square'); this.tone(1319, 1319, 0.25, 0.09, 'square', 0.07); }
  toll(): void { this.tone(660, 660, 0.1, 0.09, 'square'); this.tone(440, 440, 0.18, 0.09, 'square', 0.11); }
  bump(): void { this.tone(120, 60, 0.2, 0.4, 'square'); }
  fall(): void { this.tone(900, 90, 1.7, 0.13, 'triangle'); }
  splash(): void { this.hit(700, 0.5, 1.1, 0.9, 'lowpass'); }
  whoosh(): void { this.hit(500, 0.6, 0.9, 0.35); }
  glitch(): void { for (let i = 0; i < 4; i++) this.tone(200 + Math.random() * 1400, 100 + Math.random() * 900, 0.05, 0.06, 'sawtooth', i * 0.05); }
  win(): void { [523, 659, 784, 1047].forEach((f, i) => this.tone(f, f, 0.35, 0.1, 'triangle', i * 0.11)); }
  sad(): void { [392, 370, 349, 262].forEach((f, i) => this.tone(f, f * 0.98, i === 3 ? 0.9 : 0.24, 0.12, 'sawtooth', i * 0.26)); }
}

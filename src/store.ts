/** Küçük, bağımlılıksız durum deposu: motor yazar, arayüz okur. */
import { useSyncExternalStore } from 'react';

export type Lang = 'tr' | 'en';
export type Mode = 'intro' | 'tour' | 'walk' | 'result' | 'buy';
export type Outcome = 'win' | 'fall' | 'end' | 'limit' | 'loop';
export interface Hud { label: string; value: string; danger?: boolean; balance?: number }

export interface State {
  lang: Lang; mode: Mode; index: number; ready: boolean; moving: boolean; sound: boolean; quality: 'auto' | 'low' | 'high' | 'ultra';
  hud: Hud | null; toast: { id: number; key: string } | null; outcome: Outcome | null; progress: number; owned: number[]; error: boolean;
}
const saved = (() => { try { return localStorage.getItem('kb-lang'); } catch { return null; } })();
let state: State = {
  lang: saved === 'tr' || saved === 'en' ? saved : navigator.language.toLowerCase().startsWith('tr') ? 'tr' : 'en',
  mode: 'intro', index: 0, ready: false, moving: false, sound: true, quality: 'auto', hud: null, toast: null, outcome: null, progress: 0, owned: [], error: false,
};
const subs = new Set<() => void>(), langSubs = new Set<() => void>();
export const get = () => state;
export const lang = () => state.lang;
export function set(p: Partial<State>): void {
  const l = state.lang;
  state = { ...state, ...p };
  if (l !== state.lang) {
    try { localStorage.setItem('kb-lang', state.lang); } catch { /* özel mod */ }
    langSubs.forEach((f) => f());
  }
  subs.forEach((f) => f());
}
export const onLang = (f: () => void) => { langSubs.add(f); };
const sub = (f: () => void) => { subs.add(f); return () => { subs.delete(f); }; };
export const useStore = <T,>(sel: (s: State) => T): T => useSyncExternalStore(sub, () => sel(state));

/**
 * i18n.js — One language per screen.
 *
 * English and Chinese are complete (interface and story). 日本語 and Español keep their
 * place in the language menu, but say plainly that the story is in English for now —
 * and then the WHOLE screen is shown in English, so no screen ever mixes languages.
 */
import en from './lang/en.js';
import zh from './lang/zh.js';
import { en as mapEn, zh as mapZh } from './lang/map.js';
import { en as spotEn, zh as spotZh } from './lang/spots.js';
import { en as miniEn, zh as miniZh } from './lang/mini.js';
import { en as guideEn, zh as guideZh } from './lang/guide.js';
import { TEXT } from './events.js';
import { TITLES, ACHIEVEMENTS, EXTRA_ACH } from './endings.js';

export const LANGS = [
  { id: 'en', name: 'English', full: true },
  { id: 'zh', name: '中文', full: true },
  { id: 'ja', name: '日本語', full: false, note: '物語の文章は、いまは英語のみです。' },
  { id: 'es', name: 'Español', full: false, note: 'Por ahora, la historia está solo en inglés.' },
];
const UI = { en: { ...en, ...mapEn, ...spotEn, ...miniEn, ...guideEn }, zh: { ...zh, ...mapZh, ...spotZh, ...miniZh, ...guideZh } };
let lang = 'en';
let chosen = 'en';

export function setLang(id) { chosen = LANGS.some((l) => l.id === id) ? id : 'en'; lang = UI[chosen] ? chosen : 'en'; }
export const getLang = () => lang;
export const chosenLang = () => chosen;

// a parameter may itself be text in several languages ({en, zh}), or a key to look up ({k, p})
const val = (v) => (v && typeof v === 'object' ? (v.k ? t(v.k, v.p) : (v[lang] ?? v.en)) : v);
const fill = (s, p = {}) => String(s).replace(/\{(\w+)\}/g, (_, k) => (p[k] != null ? val(p[k]) : `{${k}}`));

/** Interface text or story text, in the current language (English as the fallback). */
export function t(key, p) {
  if (!key) return '';
  const ui = UI[lang]?.[key] ?? UI.en[key];
  if (ui != null) return fill(ui, p);
  const story = TEXT[key];
  if (story) return fill(story[lang] ?? story.en, p);
  return key;
}
export const has = (key) => UI.en[key] != null || TEXT[key] != null;
export const titleText = (id) => { const x = TITLES[id] ?? TITLES.still; return (x[lang] ?? x.en); };
export const achText = (id) => { const x = ACHIEVEMENTS[id] ?? EXTRA_ACH[id]; return x ? (x[lang] ?? x.en) : [id, '']; };

/** Age in words: days for a newborn, weeks, months, then years. */
export function ageText(days) {
  if (days < 14) return days === 1 ? t('age.day') : t('age.days', { n: days });
  if (days < 60) return t('age.weeks', { n: Math.round(days / 7) });
  const months = Math.floor(days / 30.4);
  if (months < 12) return months === 1 ? t('age.month') : t('age.months', { n: months });
  const y = Math.floor(days / 364); const m = Math.floor((days - y * 364) / 30.4);
  if (!m) return y === 1 ? t('age.year') : t('age.years', { n: y });
  return (y === 1 ? t('age.year') : t('age.years', { n: y })) + t('age.join') + (m === 1 ? t('age.month') : t('age.months', { n: m }));
}

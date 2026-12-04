import { EN } from './en';
import { ZH } from './zh';

/**
 * 화면 언어 (한국어 / English / 简体中文).
 * - 사전의 열쇠는 한국어 원문이다. tr('레인') → 영어면 'Lane'. 사전에 없으면 한국어를 그대로 쓴다.
 * - 언어를 바꾸면 프로젝트를 저장한 뒤 페이지를 새로 연다(setLang). 그래서 모듈을 불러올 때 만든 상수의 문구도 모두 새 언어가 된다.
 * - 빠진 번역은 tests/i18n.test.ts가 잡는다. tr()에는 글자 그대로의 문자열만 넘길 것(변수 X).
 */
export type Lang = 'ko' | 'en' | 'zh';
export const LANGS: { id: Lang; label: string; html: string }[] = [
  { id: 'ko', label: '한국어', html: 'ko' },
  { id: 'en', label: 'English', html: 'en' },
  { id: 'zh', label: '简体中文', html: 'zh-CN' },
];
const KEY = 'densi-lang';

function detect(): Lang {
  try {
    const saved = globalThis.localStorage?.getItem(KEY);
    if (saved === 'ko' || saved === 'en' || saved === 'zh') return saved;
  } catch { /* 저장소를 못 쓰는 환경 */ }
  const nav = (globalThis.navigator?.language ?? 'ko').toLowerCase();
  if (nav.startsWith('ko')) return 'ko';
  if (nav.startsWith('zh')) return 'zh';
  // 테스트(Node)처럼 브라우저가 아니면 원문(한국어)
  if (typeof window === 'undefined') return 'ko';
  return 'en';
}

let current: Lang = detect();
const DICTS: Record<Lang, Record<string, string> | null> = { ko: null, en: EN, zh: ZH };

export const getLang = () => current;

/** 테스트용: 새로고침 없이 언어만 바꾼다 */
export function setLangForTest(l: Lang) { current = l; }

/** 언어를 저장하고 페이지를 새로 연다. 새로 열기 전에 before(예: 프로젝트 저장)를 기다린다 */
export async function setLang(l: Lang, before?: () => Promise<unknown>) {
  try { localStorage.setItem(KEY, l); } catch { /* 무시 */ }
  try { await before?.(); } catch { /* 저장 실패해도 언어는 바꾼다 */ }
  location.reload();
}

/** 번역. vars의 {이름}을 값으로 바꾼다 */
/**
 * 한국어 원문을 키로 지금 언어의 문장을 돌려준다. 사전에 없으면 한국어 그대로.
 * 같은 한국어가 뜻에 따라 다르게 번역돼야 하면 키 끝에 `@문맥`을 붙인다(예: '레인@col' = 표의 열 이름). 한국어에서는 `@문맥`을 떼고 보여 준다.
 */
export function tr(ko: string, vars?: Record<string, string | number>): string {
  const d = DICTS[current];
  let s = (d && d[ko]) || ko.replace(/@\w+$/, '');
  if (vars) s = s.replace(/\{(\w+)\}/g, (m, k: string) => (k in vars ? String(vars[k]) : m));
  return s;
}

/** 숫자 단위 앞의 띄어쓰기 등 언어별 목록 구분자 */
export const listSep = () => (current === 'zh' ? '、' : ', ');

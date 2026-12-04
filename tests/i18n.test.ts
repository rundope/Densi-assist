import { readdirSync, readFileSync } from 'node:fs';
import { join, relative } from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { EN } from '../src/i18n/en';
import { ZH } from '../src/i18n/zh';
import { setLangForTest, tr } from '../src/i18n';

/**
 * 화면 문구 번역 검사.
 * - 코드의 tr('…') 문구가 영어·중국어 사전에 모두 있는지, {자리표시}가 같은지
 * - tr() 밖에 한국어 문구가 남아 있지 않은지 (주석·console·숨긴 기능 구간 제외)
 */

const SRC = join(__dirname, '..', 'src');
const files = (readdirSync(SRC, { recursive: true }) as string[])
  .filter((f) => /\.(ts|tsx)$/.test(f))
  .map((f) => join(SRC, f))
  .filter((f) => !relative(SRC, f).startsWith('i18n'));

/** 숨긴 표준곡선 기능: 화면에 나오지 않아 번역하지 않음 */
const SKIP_FILES = ['ui/calibration/CalibrationView.tsx', 'core/calibration.ts'];
/** tr() 밖에 있어도 되는 한국어 (언어 선택 메뉴 등 일부러 여러 언어로 쓴 것) */
const ALLOWED = ['Language / 언어 / 语言'];

const TR_LITERAL = /\btr\(\s*'((?:[^'\\]|\\.)*)'/g;
const unescape = (s: string) => s.replace(/\\n/g, '\n').replace(/\\(['\\])/g, '$1');
const placeholders = (s: string) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort().join(',');

function usedKeys() {
  const keys = new Set<string>();
  for (const f of files) for (const m of readFileSync(f, 'utf8').matchAll(TR_LITERAL)) keys.add(unescape(m[1]));
  return keys;
}

/** 주석, console 줄, i18n-ignore 구간, tr('…') 안의 글자를 지운 소스 */
function strip(src: string) {
  let s = src.replace(/\/\/ i18n-ignore-start[\s\S]*?\/\/ i18n-ignore-end/g, '');
  s = s.replace(/\/\*[\s\S]*?\*\//g, '');
  s = s.split('\n').filter((l) => !/\bconsole\./.test(l)).map((l) => l.replace(/(^|[\s;{},)])\/\/.*$/, '$1')).join('\n');
  s = s.replace(TR_LITERAL, 'tr(');
  for (const a of ALLOWED) s = s.split(a).join('');
  return s;
}

describe('i18n', () => {
  afterEach(() => setLangForTest('ko'));

  it('모든 tr() 문구가 영어·중국어 사전에 있고 자리표시가 같다', () => {
    const keys = usedKeys();
    expect(keys.size).toBeGreaterThan(300);
    const problems: string[] = [];
    for (const k of keys) {
      for (const [name, d] of [['en', EN], ['zh', ZH]] as const) {
        const v = d[k];
        if (!v) problems.push(`${name} 없음: ${k}`);
        else if (placeholders(v) !== placeholders(k.replace(/@\w+$/, ''))) problems.push(`${name} 자리표시 다름: ${k}`);
        else if (/[가-힣]/.test(v)) problems.push(`${name}에 한국어가 남음: ${k}`);
      }
    }
    expect(problems).toEqual([]);
  });

  it('사전에 쓰이지 않는 문구가 없다', () => {
    const keys = usedKeys();
    expect(Object.keys(EN).filter((k) => !keys.has(k))).toEqual([]);
    expect(Object.keys(ZH).filter((k) => !keys.has(k))).toEqual([]);
  });

  it('tr()에는 글자 그대로의 문자열만 넘긴다 (사전 검사가 가능하도록)', () => {
    const bad: string[] = [];
    for (const f of files) {
      readFileSync(f, 'utf8').split('\n').forEach((l, i) => {
        if (/\btr\((?!\s*')/.test(l) && !/function tr\(/.test(l)) bad.push(`${relative(SRC, f)}:${i + 1}`);
      });
    }
    expect(bad).toEqual([]);
  });

  it('tr() 밖에 한국어 화면 문구가 없다', () => {
    const bad: string[] = [];
    for (const f of files) {
      const rel = relative(SRC, f).replace(/\\/g, '/');
      if (SKIP_FILES.includes(rel)) continue;
      for (const l of strip(readFileSync(f, 'utf8')).split('\n')) {
        if (/[가-힣]/.test(l)) bad.push(`${rel}: ${l.trim().slice(0, 80)}`);
      }
    }
    expect(bad).toEqual([]);
  });

  it('언어별로 바뀌고 자리표시를 채운다', () => {
    expect(tr('레인 {n}', { n: 3 })).toBe('레인 3');
    expect(tr('레인@col')).toBe('레인');
    setLangForTest('en');
    expect(tr('레인 {n}', { n: 3 })).toBe('Lane 3');
    expect(tr('레인@col')).toBe('Lane');
    setLangForTest('zh');
    expect(tr('레인 {n}', { n: 3 })).toBe('泳道 3');
    // 사전에 없는 문구는 한국어 그대로
    expect(tr('사전에 없는 문구')).toBe('사전에 없는 문구');
  });
});

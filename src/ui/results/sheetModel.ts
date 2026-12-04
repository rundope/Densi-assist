import type { BandRow } from '../../core/results';
import { fmtArea, fmtPct } from '../render';
import { tr } from '../../i18n';

/**
 * 결과 시트의 열·필터·정렬·칸 선택 (화면과 무관한 순수 로직).
 * 화면 표시(text)는 반올림하지만, 복사(copy)는 반올림하지 않은 값을 쓴다.
 */
export interface SheetCol {
  key: 'lane' | 'sample' | 'band' | 'area' | 'pct' | 'note';
  label: string;
  sub: string;
  /** 숫자 열: 오른쪽 정렬, 필터는 범위(이상·이하) */
  num: boolean;
  /** 정렬·범위 필터용 값 */
  value: (r: BandRow) => number | string;
  /** 화면 표시 */
  text: (r: BandRow) => string;
  /** 복사용 값 (반올림 없음) */
  copy: (r: BandRow) => string | number;
  /** 목록(체크) 필터를 쓸지. 아니면 범위 필터 */
  list: boolean;
}

const note = (r: BandRow) => (r.saturatedPixels > 0 ? tr('포화 {n}px', { n: r.saturatedPixels }) : '');

export const SHEET_COLS: SheetCol[] = [
  { key: 'lane', label: tr('레인@col'), sub: tr('왼쪽부터'), num: true, list: true, value: (r) => r.laneIndex + 1, text: (r) => String(r.laneIndex + 1), copy: (r) => r.laneIndex + 1 },
  { key: 'sample', label: tr('샘플'), sub: tr('레인 이름'), num: false, list: true, value: (r) => r.sample, text: (r) => r.sample, copy: (r) => r.sample },
  { key: 'band', label: tr('밴드@col'), sub: tr('위에서부터'), num: true, list: true, value: (r) => r.bandIndex + 1, text: (r) => String(r.bandIndex + 1), copy: (r) => r.bandIndex + 1 },
  { key: 'area', label: tr('면적'), sub: tr('바닥선 위 넓이'), num: true, list: false, value: (r) => r.area, text: (r) => fmtArea(r.area), copy: (r) => (Number.isFinite(r.area) ? r.area : '') },
  { key: 'pct', label: tr('레인 내 비율'), sub: tr('레인 합 = 100%'), num: true, list: false, value: (r) => r.pctLane, text: (r) => fmtPct(r.pctLane), copy: (r) => (Number.isFinite(r.pctLane) ? r.pctLane : '') },
  { key: 'note', label: tr('비고'), sub: tr('포화 등'), num: false, list: true, value: note, text: note, copy: note },
];

/** 목록 필터에서 빈 값을 보여 줄 이름 */
export const BLANK = tr('(빈 칸)');
export const listKey = (c: SheetCol, r: BandRow) => c.text(r) || BLANK;

export type ColFilter =
  | { kind: 'list'; hidden: string[] } // 체크를 끈 값들
  | { kind: 'range'; min: number | null; max: number | null };

export interface SheetView {
  sort: { key: SheetCol['key']; dir: 1 | -1 } | null;
  filters: Partial<Record<SheetCol['key'], ColFilter>>;
}

export const EMPTY_VIEW: SheetView = { sort: null, filters: {} };

export function isActive(f: ColFilter | undefined): boolean {
  if (!f) return false;
  return f.kind === 'list' ? f.hidden.length > 0 : f.min != null || f.max != null;
}

/** 필터를 적용한 뒤 정렬. 다른 열의 필터만 적용한 행(목록 필터 값 후보용)도 계산할 수 있게 except를 받는다 */
export function applyView(rows: BandRow[], view: SheetView, except?: SheetCol['key']): BandRow[] {
  let out = rows.filter((r) => SHEET_COLS.every((c) => {
    if (c.key === except) return true;
    const f = view.filters[c.key];
    if (!isActive(f)) return true;
    if (f!.kind === 'list') return !f!.hidden.includes(listKey(c, r));
    const v = c.value(r);
    if (typeof v !== 'number') return true;
    return (f!.min == null || v >= f!.min) && (f!.max == null || v <= f!.max);
  }));
  if (view.sort) {
    const c = SHEET_COLS.find((x) => x.key === view.sort!.key)!;
    const dir = view.sort.dir;
    out = [...out].sort((a, b) => {
      const va = c.value(a), vb = c.value(b);
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * dir;
      return String(va).localeCompare(String(vb), 'ko', { numeric: true }) * dir;
    });
  }
  return out;
}

/** 칸 선택 범위 (행·열 번호, 양 끝 포함) */
export interface CellRange { r0: number; c0: number; r1: number; c1: number }
export const norm = (s: { ar: number; ac: number; fr: number; fc: number }): CellRange => ({
  r0: Math.min(s.ar, s.fr), r1: Math.max(s.ar, s.fr), c0: Math.min(s.ac, s.fc), c1: Math.max(s.ac, s.fc),
});

/** 선택한 칸을 엑셀에 붙여넣을 수 있는 탭 구분 글자로 (반올림 없음) */
export function rangeToTsv(rows: BandRow[], rg: CellRange, withHeader: boolean): string {
  const cols = SHEET_COLS.slice(rg.c0, rg.c1 + 1);
  const lines: string[] = [];
  if (withHeader) lines.push(cols.map((c) => (c.key === 'pct' ? tr('레인 내 비율(%)') : c.label)).join('\t'));
  for (let i = rg.r0; i <= rg.r1 && i < rows.length; i++) lines.push(cols.map((c) => String(c.copy(rows[i]))).join('\t'));
  return lines.join('\n');
}

/** 선택한 칸 중 숫자 칸의 개수·합계·평균 (엑셀 아래 상태 표시줄처럼). 레인·밴드 번호는 셈에서 뺀다 */
export function rangeStats(rows: BandRow[], rg: CellRange) {
  let n = 0, sum = 0, cells = 0;
  for (let i = rg.r0; i <= rg.r1 && i < rows.length; i++) {
    for (let j = rg.c0; j <= rg.c1; j++) {
      cells++;
      const c = SHEET_COLS[j];
      if (c.key !== 'area' && c.key !== 'pct') continue;
      const v = c.value(rows[i]);
      if (typeof v === 'number' && Number.isFinite(v)) { n++; sum += v; }
    }
  }
  return { cells, n, sum, mean: n ? sum / n : NaN };
}

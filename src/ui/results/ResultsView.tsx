import { useEffect, useMemo, useRef, useState } from 'react';
import { summarize, type BandRow, type Stat } from '../../core/results';
import type { Gel, Project } from '../../core/types';
import { useAllProcessed, useBandRows, useGelStatus } from '../../engine/hooks';
import { analyzeAllGels } from '../../state/actions';
import { useApp } from '../../state/store';
import { copyText, Help, Icon, Menu } from '../common';
import { fmt, fmtArea } from '../render';
import { ResultImage } from './ResultImage';
import {
  applyView, BLANK, EMPTY_VIEW, isActive, listKey, norm, rangeStats, rangeToTsv, SHEET_COLS,
  type ColFilter, type SheetCol, type SheetView,
} from './sheetModel';
import { tr } from '../../i18n';
import { Rich } from '../Rich';

// 엑셀 라이브러리는 크므로 내보낼 때만 불러온다
const loadExport = () => import('./export');

/**
 * 결과 화면 (2026-12-04 개편)
 * - 이미지마다 시트 하나 (아래 시트 탭). "전체" 시트는 없음
 * - 왼쪽: 그 이미지와 레인·밴드. 시트에서 고른 줄의 밴드가 파랗게 강조됨 (이미지의 밴드를 눌러도 줄이 골라짐)
 * - 오른쪽: 엑셀처럼 칸 단위 선택(끌기·Shift·방향키), Ctrl+C 복사, 열 머리 ▾에서 정렬·필터
 * - 화면의 면적은 소수점 셋째 자리. 복사·CSV·엑셀은 반올림하지 않은 값
 * - 타깃(샘플별 요약)은 숨김 → TargetSummary 참고
 */
export function ResultsView() {
  const project = useApp((s) => s.project);
  const activeGelId = useApp((s) => s.ui.activeGelId);
  const rows = useBandRows();
  const { ready, total } = useAllProcessed(project);
  const [tab, setTab] = useState<string | null>(null);
  // 시트마다 정렬·필터를 따로 기억한다 (엑셀처럼)
  const [views, setViews] = useState<Record<string, SheetView>>({});

  if (!project.gels.length) {
    return <div className="page"><div className="page-inner"><div className="card card-body">{tr('이미지를 먼저 추가하세요.')}</div></div></div>;
  }
  if (rows.length === 0 && ready === total) {
    return (
      <div className="page"><div className="page-inner">
        <div className="card card-body" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
          <div style={{ flex: 1, minWidth: 240 }}>
            <b>{tr('아직 측정된 밴드가 없습니다.')}</b>
            <div className="hint">{tr('분석 탭에서 레인과 밴드를 정하거나, 모든 이미지를 한 번에 자동으로 분석하세요.')}</div>
          </div>
          <button className="btn primary" onClick={() => analyzeAllGels()}><Icon name="wand" />{tr('모든 이미지 자동 분석')}</button>
        </div>
      </div></div>
    );
  }

  const gel = project.gels.find((g) => g.id === tab) ?? project.gels.find((g) => g.id === activeGelId) ?? project.gels[0];
  const view = views[gel.id] ?? EMPTY_VIEW;
  return (
    <GelResults key={gel.id} project={project} gel={gel} allRows={rows}
      rows={rows.filter((r) => r.gelId === gel.id)} view={view}
      setView={(v) => setViews((m) => ({ ...m, [gel.id]: v }))}
      onTab={setTab} busy={ready < total ? tr('이미지 처리 중… ({n}/{total})', { n: ready, total }) : null} />
  );
}

interface Sel { ar: number; ac: number; fr: number; fc: number; header: boolean }
type Drag = 'cell' | 'row' | 'col' | null;
const NC = SHEET_COLS.length;

function GelResults({ project, gel, allRows, rows, view, setView, onTab, busy }: {
  project: Project; gel: Gel; allRows: BandRow[]; rows: BandRow[]; view: SheetView;
  setView: (v: SheetView) => void; onTab: (id: string) => void; busy: string | null;
}) {
  const setUi = useApp((s) => s.setUi);
  const toast = useApp((s) => s.toast);
  const { data } = useGelStatus(gel);
  const shown = useMemo(() => applyView(rows, view), [rows, view]);
  const [sel, setSel] = useState<Sel | null>(null);
  const drag = useRef<Drag>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const scrollTo = useRef<{ r: number; c: number } | null>(null);
  // 복사 결과는 알림창 대신 아래 상태 줄에 잠깐 보여 준다 (알림창이 시트 탭을 가리지 않게)
  const [flash, setFlash] = useState<string | null>(null);
  const flashTimer = useRef<number>(0);
  const showFlash = (t: string) => { setFlash(t); window.clearTimeout(flashTimer.current); flashTimer.current = window.setTimeout(() => setFlash(null), 3000); };
  useEffect(() => () => window.clearTimeout(flashTimer.current), []);

  // 필터·정렬이 바뀌면 줄 번호가 달라지므로 선택을 푼다
  useEffect(() => { setSel(null); }, [view]);
  useEffect(() => {
    const up = () => { drag.current = null; };
    window.addEventListener('mouseup', up);
    return () => window.removeEventListener('mouseup', up);
  }, []);
  // 키보드·이미지 클릭으로 고른 칸이 보이도록 스크롤
  useEffect(() => {
    const t = scrollTo.current;
    if (!t || !wrap.current) return;
    scrollTo.current = null;
    wrap.current.querySelector(`[data-cell="${t.r}-${t.c}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }, [sel]);

  const rg = sel ? norm(sel) : null;
  const selectedBandIds = useMemo(() => {
    const out = new Set<string>();
    if (rg) for (let i = rg.r0; i <= rg.r1 && i < shown.length; i++) out.add(shown[i].bandId);
    return out;
  }, [rg?.r0, rg?.r1, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const visibleBandIds = useMemo(() => new Set(shown.map((r) => r.bandId)), [shown]);
  const active = sel ? shown[sel.fr] ?? null : null;
  const anyFilter = SHEET_COLS.some((c) => isActive(view.filters[c.key]));
  const saturated = rows.filter((r) => r.saturatedPixels > 0).length;
  const nonLinear = gel.display.applyToData && gel.display.gamma !== 1;
  const summary = useMemo(() => summarize(allRows, 'area', null, project.settings.referenceSample), [allRows, project.settings.referenceSample]);

  const copyRange = async () => {
    if (!rg) return;
    const ok = await copyText(rangeToTsv(shown, rg, sel!.header));
    wrap.current?.focus();
    const n = (Math.min(rg.r1, shown.length - 1) - rg.r0 + 1) * (rg.c1 - rg.c0 + 1);
    if (ok) showFlash(tr('✓ {n}칸을 복사했습니다 (반올림하지 않은 값) · 엑셀에 붙여넣으세요', { n }));
    else toast({ kind: 'error', text: tr('브라우저가 복사를 막았습니다. 엑셀 저장 버튼을 쓰세요.') });
  };

  const onKey = (e: React.KeyboardEvent) => {
    const mod = e.ctrlKey || e.metaKey;
    const last = shown.length - 1;
    if (last < 0) return;
    if (mod && e.key.toLowerCase() === 'c') { e.preventDefault(); copyRange(); return; }
    if (mod && e.key.toLowerCase() === 'a') { e.preventDefault(); setSel({ ar: 0, ac: 0, fr: last, fc: NC - 1, header: true }); return; }
    const mv: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1], Enter: [1, 0], Tab: [0, 1] };
    const m = mv[e.key];
    if (!m) return;
    e.preventDefault();
    const cur = sel ?? { ar: 0, ac: 0, fr: 0, fc: 0, header: false };
    const fr = Math.max(0, Math.min(last, cur.fr + (sel ? m[0] : 0)));
    const fc = Math.max(0, Math.min(NC - 1, cur.fc + (sel ? m[1] : 0)));
    scrollTo.current = { r: fr, c: fc };
    setSel(e.shiftKey && sel ? { ...cur, fr, fc, header: false } : { ar: fr, ac: fc, fr, fc, header: false });
  };

  const downCell = (e: React.MouseEvent, r: number, c: number) => {
    if (e.button !== 0) return;
    e.preventDefault();
    wrap.current?.focus();
    drag.current = 'cell';
    setSel((s) => (e.shiftKey && s ? { ...s, fr: r, fc: c, header: false } : { ar: r, ac: c, fr: r, fc: c, header: false }));
  };
  const enterCell = (r: number, c: number) => {
    const d = drag.current;
    if (!d) return;
    setSel((s) => (!s ? s : d === 'cell' ? { ...s, fr: r, fc: c } : d === 'row' ? { ...s, fr: r } : { ...s, fc: c }));
  };
  const downRow = (e: React.MouseEvent, r: number) => {
    if (e.button !== 0) return;
    e.preventDefault(); wrap.current?.focus(); drag.current = 'row';
    setSel((s) => (e.shiftKey && s ? { ...s, fr: r, ac: 0, fc: NC - 1 } : { ar: r, ac: 0, fr: r, fc: NC - 1, header: false }));
  };
  const downCol = (e: React.MouseEvent, c: number) => {
    if (e.button !== 0 || !shown.length) return;
    e.preventDefault(); wrap.current?.focus(); drag.current = 'col';
    setSel((s) => (e.shiftKey && s ? { ...s, fc: c, ar: 0, fr: shown.length - 1, header: true } : { ar: 0, ac: c, fr: shown.length - 1, fc: c, header: true }));
  };
  // 끌다가 표 가장자리에 닿으면 자동으로 스크롤
  const onMove = (e: React.MouseEvent) => {
    const el = wrap.current;
    if (!drag.current || !el) return;
    const b = el.getBoundingClientRect();
    if (e.clientY > b.bottom - 28) el.scrollTop += 14;
    else if (e.clientY < b.top + 60) el.scrollTop -= 14;
  };
  const pickBand = (bandId: string) => {
    const r = shown.findIndex((x) => x.bandId === bandId);
    if (r < 0) return;
    wrap.current?.focus({ preventScroll: true }); // 방향키·Ctrl+C가 바로 되도록
    // 이미지에서 고른 밴드는 그 줄의 면적 칸을 고른다 (바로 Ctrl+C·방향키로 이어서 쓰기 좋게)
    const ac = SHEET_COLS.findIndex((c) => c.key === 'area');
    scrollTo.current = { r, c: ac };
    setSel({ ar: r, ac, fr: r, fc: ac, header: false });
  };

  const stats = rg ? rangeStats(shown, rg) : null;
  let group = -1, prevLane = '';
  const grouped = !view.sort;

  return (
    <div className="results-page">
      <div className="results-head">
        <h3>{tr('결과')}</h3>
        <span className="hint">{gel.name} · {tr('레인 {n}개', { n: gel.lanes.length })} · {tr('밴드 {n}개', { n: rows.length })}{shown.length !== rows.length ? tr(' (필터 후 {n}개)', { n: shown.length }) : ''}</span>
        <Help>
          <p><b>{tr('결과 화면 읽는 법')}</b></p>
          <p><Rich text={tr('이미지마다 시트가 하나씩 있습니다. 아래 **시트 탭**으로 이미지를 바꿉니다.')} /></p>
          <p><Rich text={tr('한 줄이 밴드 하나입니다. 줄(칸)을 누르면 **왼쪽 이미지에서 그 밴드가 파랗게** 표시됩니다. 왼쪽 이미지의 밴드를 눌러도 그 줄이 골라집니다.')} /></p>
          <p><Rich text={tr('**면적**: 그래프에서 바닥선 위의 넓이 = 밴드 값입니다. **레인 내 비율**: 그 레인의 모든 밴드 면적 합을 100%로 했을 때의 비율입니다.')} /></p>
          <p><Rich text={tr('**칸 선택**: 끌어서 여러 칸, Shift+클릭·Shift+방향키로 넓히기, 줄 번호·열 제목을 누르면 줄·열 전체, Ctrl+A 전체. **Ctrl+C**로 복사해 엑셀에 붙여넣습니다. 아래 줄에 고른 칸의 개수·합계·평균이 나옵니다.')} /></p>
          <p><Rich text={tr('**정렬·필터**: 열 제목 옆 **▾**를 누릅니다. 필터가 걸린 열은 깔때기 표시가 파랗게 됩니다.')} /></p>
          <p><Rich text={tr('화면의 면적은 소수점 셋째 자리까지만 보입니다. **Ctrl+C·표 복사·CSV·엑셀**에는 반올림하지 않은 전체 값이 들어갑니다.')} /></p>
        </Help>
        <div className="spacer" />
        {busy && <span className="hint">{busy}</span>}
        {anyFilter && <button className="btn sm" onClick={() => setView({ ...view, filters: {} })}><Icon name="x" size={14} />{tr('필터 모두 해제')}</button>}
        <button className="btn sm primary" title={tr('모든 이미지 · 반올림하지 않은 값 · 기울기·위치·Volume·분석 설정 포함')}
          onClick={async () => (await loadExport()).exportXlsx(project, allRows, summary, 'area')}><Icon name="download" size={14} />{tr('엑셀 저장')}</button>
        <button className="btn sm" title={tr('모든 이미지 · 반올림하지 않은 값')}
          onClick={async () => (await loadExport()).exportCsv(project, allRows)}><Icon name="download" size={14} />{tr('CSV 저장')}</button>
        <button className="btn sm" title={tr('이 시트에 보이는 줄(필터·정렬 그대로)을 모든 열과 함께 반올림하지 않은 값으로 복사')} onClick={async () => {
          const ok = await copyText((await loadExport()).rowsToTsv(project, shown));
          if (ok) showFlash(tr('✓ 이 시트의 {n}줄을 모든 열과 함께 복사했습니다 · 엑셀에 붙여넣으세요', { n: shown.length }));
          else toast({ kind: 'error', text: tr('브라우저가 복사를 막았습니다. 엑셀 저장 버튼을 쓰세요.') });
        }}><Icon name="copy" size={14} />{tr('표 복사')}</button>
      </div>
      {(saturated > 0 || nonLinear) && (
        <div className="btn-row">
          {saturated > 0 && <span className="badge warn">{tr('포화 픽셀이 있는 밴드 {n}개 — 값이 실제보다 작게 나올 수 있음', { n: saturated })}</span>}
          {nonLinear && <span className="badge warn">{tr('이 이미지는 감마가 측정값에 적용됨')}</span>}
        </div>
      )}

      <div className="results-split">
        <section className="rimg-panel">
          <ResultImage gel={gel} data={data} visibleBandIds={visibleBandIds} selectedBandIds={selectedBandIds}
            activeBandId={active?.bandId ?? null} onPick={pickBand} />
          <div className="rimg-foot">
            {active ? (
              <>
                <span><b>{tr('레인 {n}', { n: active.laneIndex + 1 })}</b> · {active.sample} · {tr('밴드 {n}', { n: active.bandIndex + 1 })} · {tr('면적')} <b>{fmtArea(active.area)}</b></span>
                <div className="spacer" />
                <button className="btn sm" onClick={() => setUi({ tab: 'analyze', gridView: false, activeGelId: active.gelId, selectedLaneId: active.laneId, selectedBandId: active.bandId })}>
                  {tr('분석 화면에서 열기')}<Icon name="right" size={14} />
                </button>
              </>
            ) : <span className="hint">{tr('시트의 줄이나 이미지의 밴드를 누르면 여기에 표시됩니다.')}</span>}
          </div>
        </section>

        <section className="sheet-panel">
          <div className="sheet-wrap" ref={wrap} tabIndex={0} onKeyDown={onKey} onMouseMove={onMove}>
            <table className="sheet">
              <thead>
                <tr>
                  <th className="rn corner" title={tr('모두 선택 (Ctrl+A)')} onMouseDown={(e) => { e.preventDefault(); wrap.current?.focus(); if (shown.length) setSel({ ar: 0, ac: 0, fr: shown.length - 1, fc: NC - 1, header: true }); }}>#</th>
                  {SHEET_COLS.map((c, ci) => {
                    const f = view.filters[c.key];
                    const on = isActive(f) || view.sort?.key === c.key;
                    const inSel = rg && ci >= rg.c0 && ci <= rg.c1;
                    return (
                      <th key={c.key} className={`${c.num ? 'num' : ''} ${inSel ? 'hsel' : ''}`} onMouseDown={(e) => downCol(e, ci)} onMouseEnter={() => enterCell(0, ci)} title={tr('눌러서 이 열 전체 선택')}>
                        <div className="th-row">
                          <div className="th-txt">
                            <div className="th-l">{c.label}{view.sort?.key === c.key && <span className="sort">{view.sort.dir === 1 ? '▲' : '▼'}</span>}</div>
                            <div className="th-s">{c.sub}</div>
                          </div>
                          <Menu align={ci >= NC - 2 ? 'right' : 'left'} button={(open, toggle) => (
                            <button className={`filt-btn ${on ? 'on' : ''} ${open ? 'open' : ''}`} title={tr('정렬·필터')}
                              onMouseDown={(e) => e.stopPropagation()} onClick={toggle}>
                              {isActive(f) ? <Icon name="filter" size={12} /> : '▾'}
                            </button>
                          )}>
                            {(close) => <FilterMenu col={c} rows={applyView(rows, view, c.key)} view={view} setView={setView} close={close} />}
                          </Menu>
                        </div>
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody>
                {shown.length === 0 && (
                  <tr><td className="rn" /><td colSpan={NC} className="empty">{rows.length ? tr('필터에 맞는 밴드가 없습니다. 열 제목의 필터를 풀어 보세요.') : tr('이 이미지에는 측정된 밴드가 없습니다.')}</td></tr>
                )}
                {shown.map((r, i) => {
                  const newLane = r.laneId !== prevLane;
                  if (newLane) group++;
                  prevLane = r.laneId;
                  const rep = grouped && !newLane;
                  const rowSel = rg && i >= rg.r0 && i <= rg.r1;
                  const cls = [grouped && group % 2 ? 'alt' : '', grouped && newLane && i > 0 ? 'lane-start' : ''].join(' ');
                  return (
                    <tr key={r.bandId} className={cls}>
                      <td className={`rn ${rowSel ? 'hsel' : ''}`} onMouseDown={(e) => downRow(e, i)} onMouseEnter={() => enterCell(i, 0)}>{i + 1}</td>
                      {SHEET_COLS.map((c, ci) => {
                        const inSel = rowSel && ci >= rg!.c0 && ci <= rg!.c1;
                        const cur = sel && sel.fr === i && sel.fc === ci;
                        const k = [c.num ? 'num' : '', inSel ? 'in-sel' : '', cur ? 'cur' : '',
                          c.key === 'area' ? 'strong' : '', rep && (c.key === 'lane' || c.key === 'sample') ? 'rep' : '', c.key === 'note' && r.saturatedPixels > 0 ? 'warn-text' : ''].join(' ');
                        return <td key={c.key} data-cell={`${i}-${ci}`} className={k} onMouseDown={(e) => downCell(e, i, ci)} onMouseEnter={() => enterCell(i, ci)}>{c.text(r)}</td>;
                      })}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <div className="sheet-status">
            {flash ? <span className="flash">{flash}</span> : stats && rg ? (
              <>
                <span>{tr('선택 {r}줄 × {c}열', { r: Math.min(rg.r1, shown.length - 1) - rg.r0 + 1, c: rg.c1 - rg.c0 + 1 })}</span>
                {stats.n > 0 && <><span>{tr('숫자 {n}개', { n: stats.n })}</span><span>{tr('합계')} <b>{fmtArea(stats.sum)}</b></span><span>{tr('평균')} <b>{fmtArea(stats.mean)}</b></span></>}
                <span className="hint">{tr('Ctrl+C로 복사')}</span>
              </>
            ) : <span className="hint">{tr('칸을 끌어 선택하고 Ctrl+C로 복사 · 열 제목 ▾에서 정렬·필터')}</span>}
          </div>
          <div className="sheet-tabs" role="tablist">
            {project.gels.map((g) => (
              <button role="tab" key={g.id} className={g.id === gel.id ? 'on' : ''} onClick={() => onTab(g.id)} title={g.name}>
                <span className="tab-name">{g.name}</span><span className="tab-n">{allRows.filter((r) => r.gelId === g.id).length}</span>
              </button>
            ))}
          </div>
        </section>
      </div>
    </div>
  );
}

/** 열 머리 ▾ 메뉴: 정렬 + 필터 (글자·번호 열은 값 목록 체크, 숫자 값 열은 범위) */
function FilterMenu({ col, rows, view, setView, close }: { col: SheetCol; rows: BandRow[]; view: SheetView; setView: (v: SheetView) => void; close: () => void }) {
  const f = view.filters[col.key];
  const setFilter = (nf: ColFilter | undefined) => {
    const filters = { ...view.filters };
    if (nf && isActive(nf)) filters[col.key] = nf; else delete filters[col.key];
    setView({ ...view, filters });
  };
  const sort = (dir: 1 | -1 | null) => { setView({ ...view, sort: dir ? { key: col.key, dir } : null }); close(); };
  const sorted = view.sort?.key === col.key;
  return (
    <div className="filter-pop" onMouseDown={(e) => e.stopPropagation()}>
      <button onClick={() => sort(1)}>{col.num ? tr('작은 값 → 큰 값 정렬') : tr('가 → 하 정렬')}{sorted && view.sort!.dir === 1 ? ' ✓' : ''}</button>
      <button onClick={() => sort(-1)}>{col.num ? tr('큰 값 → 작은 값 정렬') : tr('하 → 가 정렬')}{sorted && view.sort!.dir === -1 ? ' ✓' : ''}</button>
      {sorted && <button onClick={() => sort(null)}>{tr('정렬 해제 (원래 순서)')}</button>}
      <hr />
      {col.list ? <ListFilter col={col} rows={rows} f={f} setFilter={setFilter} /> : <RangeFilter f={f} setFilter={setFilter} />}
      {isActive(f) && <button className="clear" onClick={() => setFilter(undefined)}><Icon name="x" size={13} />{tr('이 열의 필터 지우기')}</button>}
    </div>
  );
}

function ListFilter({ col, rows, f, setFilter }: { col: SheetCol; rows: BandRow[]; f: ColFilter | undefined; setFilter: (f: ColFilter | undefined) => void }) {
  const [q, setQ] = useState('');
  const hidden = f?.kind === 'list' ? f.hidden : [];
  const values = useMemo(() => {
    const m = new Map<string, { n: number; v: number | string }>();
    for (const r of rows) {
      const k = listKey(col, r);
      const e = m.get(k);
      if (e) e.n++; else m.set(k, { n: 1, v: col.value(r) });
    }
    // 필터로 숨긴 값도 목록에 남겨 다시 켤 수 있게
    for (const h of hidden) if (!m.has(h)) m.set(h, { n: 0, v: h });
    return [...m.entries()].sort((a, b) => {
      if (a[0] === BLANK) return 1;
      if (b[0] === BLANK) return -1;
      const va = a[1].v, vb = b[1].v;
      return typeof va === 'number' && typeof vb === 'number' ? va - vb : String(va).localeCompare(String(vb), 'ko', { numeric: true });
    });
  }, [rows, col, hidden]);
  const list = values.filter(([k]) => !q || k.toLowerCase().includes(q.toLowerCase()));
  const allOn = list.every(([k]) => !hidden.includes(k));
  const toggle = (k: string) => setFilter({ kind: 'list', hidden: hidden.includes(k) ? hidden.filter((x) => x !== k) : [...hidden, k] });
  const toggleAll = () => {
    const keys = list.map(([k]) => k);
    setFilter({ kind: 'list', hidden: allOn ? [...new Set([...hidden, ...keys])] : hidden.filter((h) => !keys.includes(h)) });
  };
  return (
    <div className="lf">
      <input type="text" placeholder={tr('검색')} value={q} onChange={(e) => setQ(e.target.value)} />
      <div className="lf-list">
        <label className="lf-all"><input type="checkbox" checked={allOn} onChange={toggleAll} />{tr('(모두 선택)')}</label>
        {list.map(([k, e]) => (
          <label key={k}><input type="checkbox" checked={!hidden.includes(k)} onChange={() => toggle(k)} /><span className="lf-v">{k}</span><span className="lf-n">{e.n}</span></label>
        ))}
      </div>
    </div>
  );
}

function RangeFilter({ f, setFilter }: { f: ColFilter | undefined; setFilter: (f: ColFilter | undefined) => void }) {
  const cur = f?.kind === 'range' ? f : { kind: 'range' as const, min: null, max: null };
  const num = (s: string) => (s.trim() === '' || !Number.isFinite(Number(s)) ? null : Number(s));
  return (
    <div className="rf">
      <div className="rf-title">{tr('값 범위로 거르기')}</div>
      <label>{tr('이상 (≥)')}<input type="number" defaultValue={cur.min ?? ''} placeholder={tr('최솟값')} onChange={(e) => setFilter({ ...cur, min: num(e.target.value) })} /></label>
      <label>{tr('이하 (≤)')}<input type="number" defaultValue={cur.max ?? ''} placeholder={tr('최댓값')} onChange={(e) => setFilter({ ...cur, max: num(e.target.value) })} /></label>
    </div>
  );
}

// i18n-ignore-start (숨긴 타깃 요약: 다시 켤 때 번역)
/**
 * 타깃별 샘플 요약(평균 ± SD, 기준 샘플 대비 상대값, 막대그래프).
 * 2026-12-04 타깃 기능을 화면에서 숨기면서 렌더링하지 않음. 다시 켤 때 ResultsView에 넣는다.
 */
export function TargetSummary({ project, rows }: { project: Project; rows: BandRow[] }) {
  const update = useApp((s) => s.update);
  const [chartTarget, setChartTarget] = useState<string | null>(null);
  const ref = project.settings.referenceSample;
  const summary = useMemo(() => summarize(rows, 'area', null, ref), [rows, ref]);
  const tname = (id: string | null) => project.targets.find((t) => t.id === id)?.name ?? '';
  const activeTarget = chartTarget && summary.targets.includes(chartTarget) ? chartTarget : summary.targets[0] ?? null;
  if (!summary.cells.length) return null;
  return (
    <div className="card">
      <div className="card-head">
        <h3>샘플별 요약</h3>
        <span className="hint">같은 샘플 이름의 레인을 모아 평균 ± 표준편차</span>
        <div className="spacer" />
        <label className="hint" style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          기준 샘플 (= 1)
          <select value={ref ?? ''} onChange={(e) => update((d) => { d.settings.referenceSample = e.target.value || null; })} style={{ width: 'auto' }}>
            <option value="">없음</option>
            {summary.samples.map((s) => <option key={s} value={s}>{s}</option>)}
          </select>
        </label>
      </div>
      <div className="card-body" style={{ display: 'grid', gap: 14 }}>
        <div className="table-wrap" style={{ maxHeight: 360 }}>
          <table className="tbl">
            <thead>
              <tr>
                <th>샘플</th>
                {summary.targets.map((t) => (
                  <th key={t} className="num">{tname(t)} 면적{ref && <span className="hint"> · 상대값</span>}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {summary.samples.map((s) => (
                <tr key={s} className={s === ref ? 'sel' : ''}>
                  <td><b>{s}</b>{s === ref && <span className="badge accent" style={{ marginLeft: 6 }}>기준</span>}</td>
                  {summary.targets.map((t) => {
                    const c = summary.cells.find((x) => x.sample === s && x.targetId === t);
                    return (
                      <td key={t} className="num">
                        {c ? <>{statText(c.raw)} <span className="hint">(n={c.raw.n})</span>{ref && c.relative && <b style={{ marginLeft: 8 }}>{fmt(c.relative.mean, 3)}×</b>}</> : '–'}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        {activeTarget && (
          <div>
            <div className="btn-row" style={{ marginBottom: 6 }}>
              <b>그래프</b>
              <select value={activeTarget} onChange={(e) => setChartTarget(e.target.value)} style={{ width: 'auto' }}>
                {summary.targets.map((t) => <option key={t} value={t}>{tname(t)}</option>)}
              </select>
              <span className="hint">{ref ? `${ref} 대비 상대값` : '평균 면적'} · 막대 = 평균, 점 = 각 레인, 선 = 표준편차</span>
            </div>
            <BarChart
              data={summary.samples.map((s) => {
                const c = summary.cells.find((x) => x.sample === s && x.targetId === activeTarget);
                return { sample: s, stat: c ? (ref ? c.relative : c.raw) : null };
              })}
              color={project.targets.find((t) => t.id === activeTarget)?.color ?? '#2f7fd8'}
              refLine={!!ref}
            />
          </div>
        )}
      </div>
    </div>
  );
}

function statText(s: Stat | null) {
  if (!s) return '–';
  return `${fmtArea(s.mean)}${s.n > 1 && Number.isFinite(s.sd) ? ` ± ${fmtArea(s.sd)}` : ''}`;
}

function BarChart({ data: raw, color, refLine }: { data: { sample: string; stat: Stat | null }[]; color: string; refLine: boolean }) {
  const data = raw.filter((d) => d.stat) as { sample: string; stat: Stat }[];
  if (!data.length) return <div className="hint">표시할 값이 없습니다.</div>;
  const W = Math.max(420, data.length * 90), H = 260;
  const pad = { l: 60, r: 16, t: 14, b: 46 };
  let max = 0;
  for (const d of data) for (const v of d.stat.values) max = Math.max(max, v, d.stat.mean + (Number.isFinite(d.stat.sd) ? d.stat.sd : 0));
  max = max * 1.12 || 1;
  const iw = W - pad.l - pad.r, ih = H - pad.t - pad.b;
  const bw = (iw / data.length) * 0.56;
  const X = (i: number) => pad.l + (i + 0.5) * (iw / data.length);
  const Y = (v: number) => pad.t + ih - (v / max) * ih;
  const ticks = Array.from({ length: 5 }, (_, i) => (max / 4) * i);
  return (
    <div style={{ overflowX: 'auto' }}>
      <svg width={W} height={H} className="chart" style={{ height: H, width: W }}>
        {ticks.map((t) => (
          <g key={t}>
            <line x1={pad.l} x2={W - pad.r} y1={Y(t)} y2={Y(t)} stroke="var(--chart-grid)" />
            <text x={pad.l - 6} y={Y(t)} textAnchor="end" dominantBaseline="middle">{fmt(t, 3)}</text>
          </g>
        ))}
        {refLine && <line x1={pad.l} x2={W - pad.r} y1={Y(1)} y2={Y(1)} stroke="var(--text-3)" strokeDasharray="4 3" />}
        {data.map((d, i) => {
          const st = d.stat;
          const sd = Number.isFinite(st.sd) ? st.sd : 0;
          return (
            <g key={d.sample}>
              <rect x={X(i) - bw / 2} y={Y(st.mean)} width={bw} height={Math.max(0, Y(0) - Y(st.mean))} fill={color} fillOpacity={0.75} rx={3} />
              {sd > 0 && (
                <g stroke="var(--text)" strokeWidth={1.3}>
                  <line x1={X(i)} x2={X(i)} y1={Y(st.mean + sd)} y2={Y(Math.max(0, st.mean - sd))} />
                  <line x1={X(i) - 7} x2={X(i) + 7} y1={Y(st.mean + sd)} y2={Y(st.mean + sd)} />
                  <line x1={X(i) - 7} x2={X(i) + 7} y1={Y(Math.max(0, st.mean - sd))} y2={Y(Math.max(0, st.mean - sd))} />
                </g>
              )}
              {st.values.map((v, k) => (
                <circle key={k} cx={X(i) + (st.values.length > 1 ? (k / (st.values.length - 1) - 0.5) * bw * 0.5 : 0)} cy={Y(v)} r={3.2} fill="var(--panel)" stroke="var(--text)" strokeWidth={1.2} />
              ))}
              <text x={X(i)} y={Y(st.mean + sd) - 6} textAnchor="middle" style={{ fill: 'var(--text)', fontWeight: 600 }}>{fmt(st.mean, 3)}</text>
              <text x={X(i)} y={H - pad.b + 16} textAnchor="middle" style={{ fill: 'var(--text-2)' }}>{d.sample.length > 14 ? d.sample.slice(0, 13) + '…' : d.sample}</text>
              <text x={X(i)} y={H - pad.b + 30} textAnchor="middle">n={st.n}</text>
            </g>
          );
        })}
        <line x1={pad.l} x2={W - pad.r} y1={Y(0)} y2={Y(0)} stroke="var(--line-strong)" />
      </svg>
    </div>
  );
}
// i18n-ignore-end

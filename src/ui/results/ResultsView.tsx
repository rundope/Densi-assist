import { useMemo, useState } from 'react';
import { summarize, type BandRow, type Stat } from '../../core/results';
import type { Project } from '../../core/types';
import { useAllProcessed, useBandRows } from '../../engine/hooks';
import { analyzeAllGels } from '../../state/actions';
import { useApp } from '../../state/store';
import { copyText, Help, Icon } from '../common';
import { fmt, fmtArea, fmtPct } from '../render';

// 엑셀 라이브러리는 크므로 내보낼 때만 불러온다
const loadExport = () => import('./export');

/**
 * 결과 화면: 엑셀 시트처럼 보이는 밴드 표 하나.
 * - 아래 시트 탭으로 "전체" 또는 이미지 한 장씩 본다
 * - 같은 레인의 밴드는 같은 바탕색으로 묶고, 반복되는 이미지·레인·샘플은 흐리게
 * - 면적은 화면에서만 소수점 셋째 자리. 표 복사·CSV·엑셀은 반올림하지 않은 값
 * - 타깃(샘플별 요약)은 2026-12-04 사용자 요청으로 숨김 → TargetSummary 참고
 */
export function ResultsView() {
  const project = useApp((s) => s.project);
  const setUi = useApp((s) => s.setUi);
  const toast = useApp((s) => s.toast);
  const rows = useBandRows();
  const { ready, total } = useAllProcessed(project);
  const [tab, setTab] = useState<string>('all');

  const ref = project.settings.referenceSample;
  // 엑셀의 "샘플별 요약" 시트용 (타깃이 지정된 밴드가 있을 때만 생김)
  const summary = useMemo(() => summarize(rows, 'area', null, ref), [rows, ref]);
  const gelTab = tab !== 'all' && project.gels.some((g) => g.id === tab) ? tab : 'all';
  const shown = useMemo(() => (gelTab === 'all' ? rows : rows.filter((r) => r.gelId === gelTab)), [rows, gelTab]);
  const saturated = rows.filter((r) => r.saturatedPixels > 0).length;
  const nonLinear = project.gels.filter((g) => g.display.applyToData && g.display.gamma !== 1);

  if (!project.gels.length) {
    return <div className="page"><div className="page-inner"><div className="card card-body">이미지를 먼저 추가하세요.</div></div></div>;
  }

  const goTo = (r: BandRow) => setUi({ tab: 'analyze', gridView: false, activeGelId: r.gelId, selectedLaneId: r.laneId, selectedBandId: r.bandId });
  const count = (gelId: string) => rows.filter((r) => r.gelId === gelId).length;

  return (
    <div className="page">
      <div className="page-inner">
        {ready < total && <div className="note info">이미지 처리 중… ({ready}/{total})</div>}

        {rows.length === 0 && ready === total ? (
          <div className="card card-body" style={{ display: 'flex', gap: 12, alignItems: 'center', flexWrap: 'wrap' }}>
            <div style={{ flex: 1, minWidth: 240 }}>
              <b>아직 측정된 밴드가 없습니다.</b>
              <div className="hint">분석 탭에서 레인과 밴드를 정하거나, 모든 이미지를 한 번에 자동으로 분석하세요.</div>
            </div>
            <button className="btn primary" onClick={() => analyzeAllGels()}><Icon name="wand" />모든 이미지 자동 분석</button>
          </div>
        ) : (
          <div className="card sheet-card">
            <div className="card-head">
              <h3>결과 시트</h3>
              <span className="hint">이미지 {project.gels.length}장 · 밴드 {rows.length}개</span>
              <Help>
                <p><b>결과 시트 읽는 법</b></p>
                <p>한 줄이 밴드 하나입니다. 같은 레인의 밴드는 같은 바탕색으로 묶여 있고, 위에서 아래로 밴드 번호 순서입니다.</p>
                <p><b>면적</b>: 밴드 진하기를 합한 값입니다. 그래프에서 바닥선(주황 점선) 위의 넓이입니다. 값이 클수록 밴드가 진합니다.</p>
                <p><b>레인 내 비율</b>: 그 레인의 모든 밴드 면적을 더한 값 중 이 밴드가 차지하는 비율입니다. 한 레인의 비율을 모두 더하면 100%입니다.</p>
                <p><b>기울기</b>: 밴드를 비스듬히 잡은 정도(px)입니다. 0이면 수평입니다.</p>
                <p>화면의 면적은 소수점 셋째 자리까지만 보여 줍니다. <b>표 복사·CSV·엑셀</b>에는 반올림하지 않은 전체 값이 들어갑니다.</p>
                <p>줄을 누르면 분석 화면에서 그 밴드로 이동합니다. 제목 칸을 누르면 정렬됩니다(한 번 더 누르면 반대로, 세 번째는 원래 순서).</p>
              </Help>
              <div className="spacer" />
              <button className="btn sm primary" title="모든 이미지 · 반올림하지 않은 값 · 분석 설정 시트 포함"
                onClick={async () => (await loadExport()).exportXlsx(project, rows, summary, 'area')}><Icon name="download" size={14} />엑셀 저장</button>
              <button className="btn sm" title="모든 이미지 · 반올림하지 않은 값"
                onClick={async () => (await loadExport()).exportCsv(project, rows)}><Icon name="download" size={14} />CSV 저장</button>
              <button className="btn sm" title="지금 보이는 시트(탭·정렬 그대로)를 반올림하지 않은 값으로 복사" onClick={async () => {
                const ok = await copyText((await loadExport()).rowsToTsv(project, sortedRef.current ?? shown));
                toast(ok
                  ? { kind: 'success', text: `보이는 표 ${shown.length}줄을 복사했습니다. 엑셀에 바로 붙여넣으세요.` }
                  : { kind: 'error', text: '브라우저가 복사를 막았습니다. 엑셀 저장 버튼을 쓰세요.' });
              }}><Icon name="copy" size={14} />표 복사</button>
            </div>
            {(saturated > 0 || nonLinear.length > 0) && (
              <div className="card-body btn-row" style={{ paddingBottom: 0 }}>
                {saturated > 0 && <span className="badge warn">포화 픽셀이 있는 밴드 {saturated}개 — 값이 실제보다 작게 나올 수 있음</span>}
                {nonLinear.length > 0 && <span className="badge warn">감마가 측정값에 적용된 이미지: {nonLinear.map((g) => g.name).join(', ')}</span>}
              </div>
            )}
            <SheetTable rows={shown} showImage={gelTab === 'all'} onRow={goTo} key={gelTab} />
            <div className="sheet-tabs" role="tablist">
              <button role="tab" className={gelTab === 'all' ? 'on' : ''} onClick={() => setTab('all')}>전체 <span>{rows.length}</span></button>
              {project.gels.map((g) => (
                <button role="tab" key={g.id} className={gelTab === g.id ? 'on' : ''} onClick={() => setTab(g.id)} title={g.name}>
                  {g.name} <span>{count(g.id)}</span>
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

// 표 복사 때 지금 화면의 정렬 순서를 그대로 쓰기 위해 SheetTable이 채움
const sortedRef: { current: BandRow[] | null } = { current: null };

type SortKey = 'gelName' | 'laneIndex' | 'sample' | 'bandIndex' | 'area' | 'pctLane' | 'tilt';

function SheetTable({ rows, showImage, onRow }: { rows: BandRow[]; showImage: boolean; onRow: (r: BandRow) => void }) {
  const [sort, setSort] = useState<{ key: SortKey; dir: 1 | -1 } | null>(null);
  const sorted = useMemo(() => {
    if (!sort) return rows;
    return [...rows].sort((a, b) => {
      const va = a[sort.key], vb = b[sort.key];
      if (typeof va === 'number' && typeof vb === 'number') return (va - vb) * sort.dir;
      return String(va ?? '').localeCompare(String(vb ?? ''), 'ko', { numeric: true }) * sort.dir;
    });
  }, [rows, sort]);
  sortedRef.current = sorted;
  // 정렬: 오름차순 → 내림차순 → 원래 순서
  const cycle = (key: SortKey) => setSort((s) => (s?.key !== key ? { key, dir: 1 } : s.dir === 1 ? { key, dir: -1 } : null));
  const th = (key: SortKey, label: string, sub: string, num = false) => (
    <th className={num ? 'num' : ''} onClick={() => cycle(key)} title="눌러서 정렬">
      <div className="th-l">{label}{sort?.key === key ? <span className="sort">{sort.dir === 1 ? '▲' : '▼'}</span> : null}</div>
      <div className="th-s">{sub}</div>
    </th>
  );

  // 레인 묶음: 정렬하지 않았을 때만 바탕색으로 묶고 반복 값을 흐리게
  let group = -1, prevLane = '', prevGel = '';
  return (
    <div className="sheet-wrap">
      <table className="sheet">
        <thead>
          <tr>
            <th className="rn" title="줄 번호">#</th>
            {showImage && th('gelName', '이미지', '')}
            {th('laneIndex', '레인', '왼쪽부터', true)}
            {th('sample', '샘플', '레인 이름')}
            {th('bandIndex', '밴드', '위에서부터', true)}
            {th('area', '면적', '바닥선 위 넓이', true)}
            {th('pctLane', '레인 내 비율', '레인 합 = 100%', true)}
            {th('tilt', '기울기', 'px', true)}
            <th className="note-col"><div className="th-l">비고</div><div className="th-s">&nbsp;</div></th>
          </tr>
        </thead>
        <tbody>
          {sorted.map((r, i) => {
            const newLane = r.laneId !== prevLane;
            const newGel = r.gelId !== prevGel;
            if (newLane) group++;
            prevLane = r.laneId; prevGel = r.gelId;
            const grouped = !sort;
            const rep = grouped && !newLane; // 같은 레인의 두 번째 줄부터
            const repGel = grouped && !newGel; // 같은 이미지의 두 번째 줄부터
            const cls = ['click'];
            if (grouped && group % 2) cls.push('alt');
            if (grouped && newLane && i > 0) cls.push(newGel ? 'gel-start' : 'lane-start');
            return (
              <tr key={r.bandId} className={cls.join(' ')} onClick={() => onRow(r)} title="누르면 분석 화면의 이 밴드로 이동">
                  <td className="rn">{i + 1}</td>
                  {showImage && <td className={repGel ? 'rep' : 'img'}>{r.gelName}</td>}
                  <td className={`num ${rep ? 'rep' : ''}`}>{r.laneIndex + 1}</td>
                  <td className={rep ? 'rep' : ''}>{r.sample}</td>
                  <td className="num">{r.bandIndex + 1}</td>
                  <td className="num strong">{fmtArea(r.area)}</td>
                  <td className="num">{fmtPct(r.pctLane)}</td>
                  <td className={`num ${r.tilt ? '' : 'rep'}`}>{r.tilt ?? 0}</td>
                  <td className="note-col">{r.saturatedPixels > 0 && <span className="warn-text">포화 {r.saturatedPixels}px</span>}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}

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

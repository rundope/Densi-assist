import { useState, type ReactNode } from 'react';
import { BASELINES, BASELINE_MAP, GROUP_LABELS, UNIT_LANE_PCT, VISIBLE_BASELINES, cloneSpec, makeSpec, type BaselineGroup } from '../../core/baseline/registry';
import type { Background2DMethod, BaselineMethod, BaselineSpec, Gel, Polarity, Project } from '../../core/types';
import { analyzeLane, type ProcessedGel } from '../../engine/engine';
import { newTarget, syncLaneBoxes } from '../../state/project';
import { findGel, useApp } from '../../state/store';
import { autoDetectLanes, copyLanesToGel, copySettingsToAll } from '../../state/actions';
import { copyText, Icon, Menu, NumberSlider, Seg, Help } from '../common';
import { fmtArea, fmtPct } from '../render';
import { BAND_DEFAULT_COLOR } from '../colors';
import { tr } from '../../i18n';
import { Rich } from '../Rich';

/** 왼쪽 패널: 지금 단계에 필요한 내용만 보여준다 (① 이미지 준비 / ② 레인 / ③ 밴드) */
export function Inspector({ gel, data }: { gel: Gel; data: ProcessedGel | null }) {
  const project = useApp((s) => s.project);
  const tool = useApp((s) => s.ui.tool);
  return (
    <aside className="inspector">
      {tool === 'select' && <PrepareSettings gel={gel} />}
      {tool === 'lane' && (
        <Block id="lanes" title={tr('레인')} sub={tr('이미지에서 시료 한 줄 = 레인 하나')} big>
          <LanesSection gel={gel} project={project} />
        </Block>
      )}
      {(tool === 'band' || tool === 'baseline') && (
        <>
          <Block id="background" n={1} title={tr('배경 제거')} sub={tr('① 이미지 준비에서 이미 적용한 설정 · 한 번 더 고치고 싶을 때만 조절')}
            help={BG_HELP}>
            <BackgroundSection gel={gel} />
          </Block>
          <Block id="baseline" n={2} title={tr('베이스라인')} sub={tr('밴드 밑 바닥선(주황 점선)을 정하는 방법')}>
            <BaselineSection gel={gel} project={project} />
          </Block>
          <Block id="bands" n={3} title={tr('밴드')} sub={tr('선택한 레인의 밴드 · 기울기, 면적, 복사')}>
            <BandsSection gel={gel} data={data} project={project} />
          </Block>
        </>
      )}
    </aside>
  );
}

/**
 * 왼쪽 패널의 기능 한 묶음. 테두리 있는 카드로 나눠 "여기까지가 이 기능"이 보이게 한다.
 * 카드 안을 누르거나 조절하면 그 카드가 강조되고(activeBlock), 위쪽 Spoonbill 안내가 그 기능에 맞춰 바뀐다.
 */
/** 마우스·터치로 누르는 중인지 (누르는 동안 생기는 focus는 강조 변경에 쓰지 않기 위해) */
let pointerIsDown = false;
if (typeof window !== 'undefined') {
  window.addEventListener('pointerdown', () => { pointerIsDown = true; }, true);
  window.addEventListener('pointerup', () => { setTimeout(() => { pointerIsDown = false; }); }, true);
  window.addEventListener('pointercancel', () => { pointerIsDown = false; }, true);
}

function Block({ id, n, title, sub, help, big, children }: { id: string; n?: number; title: string; sub?: string; help?: ReactNode; big?: boolean; children: ReactNode }) {
  const active = useApp((s) => s.ui.activeBlock === id);
  const activate = () => { if (useApp.getState().ui.activeBlock !== id) useApp.getState().setUi({ activeBlock: id }); };
  // 강조는 클릭이 끝난 뒤(click)에 바꾼다. 누르는 순간(pointerdown·focus) 바꾸면 위쪽 안내 말풍선 높이가 달라져
  // 화면이 밀리고, 누르던 버튼에서 손을 뗄 때 다른 곳이 되어 클릭이 사라진다. 키보드(Tab) 이동만 focus로 처리한다.
  return (
    <section className={`block ${big ? 'big' : ''} ${active ? 'active' : ''}`} onClickCapture={activate}
      onFocusCapture={() => { if (!pointerIsDown) activate(); }} aria-label={title}>
      <header className="block-head">
        <h3>{n != null && <span className="block-num">{n}</span>}{title}{help && <Help>{help}</Help>}</h3>
        {sub && <p>{sub}</p>}
      </header>
      <div className="block-body">{children}</div>
    </section>
  );
}

function useGelUpdate(gelId: string) {
  const update = useApp((s) => s.update);
  return (fn: (g: Gel, d: Project) => void, key?: string) => update((d) => { const g = findGel(d, gelId); if (g) fn(g, d); }, key);
}

// ---------------- ① 이미지 준비 ----------------

const POLARITY_CHOICES: { value: Polarity; title: string; sub: string }[] = [
  { value: 'dark-bands', title: tr('어두운 밴드'), sub: tr('밝은 배경에 어두운 띠 (쿠마시·은염색·대부분의 화학발광)') },
  { value: 'light-bands', title: tr('밝은 밴드'), sub: tr('어두운 배경에 밝은 띠 (형광)') },
  { value: 'dark-bands-od', title: tr('어두운 밴드 (OD 변환)'), sub: tr('필름·투과광 스캔에서 흡광도로 계산') },
];

/** ① 이미지 준비 단계의 설정: 밴드 색, 이미지 보정, 배경 제거를 한 화면에 모아서 보여준다 */
function PrepareSettings({ gel }: { gel: Gel }) {
  const up = useGelUpdate(gel.id);
  const p = gel.preprocess;
  const d = gel.display;
  return (
    <>
      <Block id="polarity" n={1} title={tr('밴드 색')} sub={tr('이미지에서 밴드가 어떻게 보이나요?')}
        help={tr('측정에서 어느 쪽을 신호로 볼지 정합니다. 화면의 이미지는 바뀌지 않고, 아래 그래프와 측정값에 반영됩니다. 이미지에서 밴드가 어두우면 "어두운 밴드"를 고르세요.')}>
        <div className="choice-list" role="radiogroup" aria-label={tr('밴드 색')}>
          {POLARITY_CHOICES.map((c) => (
            <button key={c.value} role="radio" aria-checked={p.polarity === c.value} className={`choice ${p.polarity === c.value ? 'on' : ''}`}
              onClick={() => up((g) => { g.preprocess.polarity = c.value; })}>
              <span className="radio" aria-hidden />
              <span className="choice-text"><b>{c.title}</b><small>{c.sub}</small></span>
            </button>
          ))}
        </div>
      </Block>

      <Block id="correction" n={2} title={tr('이미지 보정')} sub={tr('오른쪽 "보정 후" 이미지에 바로 반영됩니다')}>
        {gel.isRGB && (
          <div className="field">
            <div className="label"><span>{tr('컬러 → 흑백')}<Help>{tr('컬러 이미지를 흑백으로 바꾸는 방법입니다. 이미지가 이미 흑백(색 없음)이면 무엇을 골라도 결과가 같습니다.')}</Help></span></div>
            <Seg value={p.grayMode} onChange={(v) => up((g) => { g.preprocess.grayMode = v as Gel['preprocess']['grayMode']; })}
              options={[{ value: 'luminance', label: tr('밝기'), title: tr('밝기 (기본)') }, { value: 'mean', label: tr('평균'), title: tr('RGB 평균') },
                { value: 'red', label: tr('빨강') }, { value: 'green', label: tr('초록') }, { value: 'blue', label: tr('파랑') }]} />
          </div>
        )}
        <NumberSlider label={tr('기울기 보정')} help={tr('사진이 살짝 기울어 찍혔을 때 바로잡습니다. 측정에 반영됩니다.')} unit={tr('도')} min={-10} max={10} step={0.1} value={p.rotateFine}
          onChange={(v) => up((g) => { g.preprocess.rotateFine = v; }, 'rotateFine')} />
        <NumberSlider label={tr('감마 (밝기 조절)')} min={0.1} max={4} step={0.05} value={d.gamma}
          help={tr('화면 밝기 곡선을 바꿉니다. 1이 원래 밝기이고, 1보다 크면 어두운 곳이 밝아집니다. 측정에도 적용하면 밴드 사이 비율이 실제와 달라질 수 있어 감마가 1이 아닐 때 결과에 표시가 남습니다.')}
          extra={<label className="label-extra" title={tr('켜면 감마를 측정에도 사용합니다')}><input type="checkbox" checked={d.applyToData} onChange={(e) => up((g) => { g.display.applyToData = e.target.checked; })} />{tr('측정에도 적용')}</label>}
          onChange={(v) => up((g) => { g.display.gamma = v; }, 'gamma')} />
        <NumberSlider label={tr('부드럽게 (노이즈 제거)')} unit="px" min={0} max={3} step={0.1} value={d.smooth ?? 0}
          help={tr('점무늬·잡음을 줄입니다(가우시안 블러). 측정에도 적용하면 부드러워진 이미지에서 밴드를 읽습니다. 값이 클수록 가는 밴드가 퍼질 수 있으니 필요한 만큼만 쓰세요.')}
          extra={<label className="label-extra" title={tr('켜면 부드럽게 한 이미지에서 측정합니다')}><input type="checkbox" checked={d.smoothApply ?? true} onChange={(e) => up((g) => { g.display.smoothApply = e.target.checked; })} />{tr('측정에도 적용')}</label>}
          onChange={(v) => up((g) => { g.display.smooth = v; }, 'smooth')} />
      </Block>

      <Block id="background" n={3} title={tr('배경 제거')} sub={tr('이미지 전체의 얼룩·그늘 (선택)')} help={BG_HELP}>
        <BackgroundSection gel={gel} />
      </Block>
    </>
  );
}

const BG_HELP = tr('이미지 전체의 얼룩·그늘을 지웁니다. 보통은 꺼 두고 ③ 밴드 단계의 베이스라인만 써도 충분합니다. 롤링볼·파라볼로이드는 배경을 0으로 맞추고, 상수 빼기는 배경 값 하나를 빼며, 얼룩만 고르게는 전체 밝기를 유지한 채 얼룩만 고릅니다. 강도로 얼마나 뺄지 조절할 수 있습니다. ① 이미지 준비와 ③ 밴드 단계에서 같은 설정을 바꿉니다.');

const BG_METHODS: { value: Background2DMethod; label: string; sub: string }[] = [
  { value: 'none', label: tr('사용 안 함'), sub: tr('배경을 건드리지 않습니다.') },
  { value: 'rolling-ball', label: tr('롤링볼'), sub: tr('배경 전체를 0으로 맞춥니다 (ImageJ 방식).') },
  { value: 'paraboloid', label: tr('파라볼로이드'), sub: tr('완만하게 휘는 배경에 알맞습니다 (ImageJ 방식).') },
  { value: 'constant', label: tr('상수 빼기'), sub: tr('이미지의 배경 값 하나를 통째로 뺍니다.') },
  { value: 'flatten', label: tr('얼룩만 고르게'), sub: tr('밝기 얼룩만 고르게 하고 전체 밝기는 유지합니다.') },
];

function BackgroundSection({ gel }: { gel: Gel }) {
  const up = useGelUpdate(gel.id);
  const b = gel.background;
  const cur = BG_METHODS.find((m) => m.value === b.method) ?? BG_METHODS[0];
  return (
    <>
      <div className="chips" role="radiogroup" aria-label={tr('배경 제거 방법')}>
        {BG_METHODS.map((m) => (
          <button key={m.value} role="radio" aria-checked={b.method === m.value} className={`chip ${b.method === m.value ? 'on' : ''}`}
            onClick={() => up((g) => { g.background.method = m.value; })}>{m.label}</button>
        ))}
      </div>
      <div className="hint" style={{ margin: '2px 0 12px' }}>{cur.sub}</div>
      {b.method !== 'none' && (
        <>
          {b.method === 'constant' ? (
            <NumberSlider label={tr('기준 위치')} unit="%" min={0} max={50} step={1} value={b.constantPct ?? 10}
              help={tr('신호가 낮은 쪽(배경에 해당) 몇 %의 값을 배경으로 볼지 정합니다. 밴드가 이미지를 많이 차지하면 낮게, 배경이 넓으면 높게 잡으세요.')}
              onChange={(v) => up((g) => { g.background.constantPct = Math.round(v); }, 'bgConst')} />
          ) : (
            <NumberSlider label={tr('반경')} unit="px" min={2} max={400} step={1} value={b.radius}
              help={tr('가장 두꺼운 밴드보다 크게 잡으세요.')}
              onChange={(v) => up((g) => { g.background.radius = Math.round(v); }, 'bgRadius')} />
          )}
          <NumberSlider label={tr('강도')} unit="%" min={0} max={100} step={5} value={b.strength ?? 100}
            help={tr('추정한 배경을 얼마나 뺄지 정합니다. 100%는 모두 빼고, 낮추면 일부만 빼서 약하게 제거합니다.')}
            onChange={(v) => up((g) => { g.background.strength = Math.round(v); }, 'bgStrength')} />
          {b.method !== 'constant' && (
            <label className="check"><input type="checkbox" checked={b.presmooth} onChange={(e) => up((g) => { g.background.presmooth = e.target.checked; })} />{tr('잡티 무시')}
              <Help><Rich text={tr('배경을 계산하기 전에 이미지를 3×3 픽셀씩 살짝 뭉개서, 작은 먼지·잡음 점 때문에 배경이 잘못 낮게 잡히지 않게 합니다(기본은 꺼짐). 단, 잡음이 많은 이미지(8-bit 캡처·파워포인트 복사본 등)에서는 배경을 너무 높게 잡아 **흐린 밴드를 깎을 수 있습니다**. 켜고 끈 상태로 결과를 비교해 보세요.')} /></Help></label>
          )}
        </>
      )}
    </>
  );
}

// ---------------- ③ 레인 ----------------

function LanesSection({ gel, project }: { gel: Gel; project: Project }) {
  const up = useGelUpdate(gel.id);
  const ui = useApp((s) => s.ui);
  const setUi = useApp((s) => s.setUi);
  const [pasteOpen, setPasteOpen] = useState(false);
  const [pasteText, setPasteText] = useState('');
  const ref = gel.lanes.find((l) => l.id === ui.selectedLaneId) ?? gel.lanes[0];
  const others = project.gels.filter((g) => g.id !== gel.id);

  const howTo = (
    <ol className="howto">
      <li>
        <b>{tr('레인 잡기')}</b>
        <span><Rich text={tr('직접: 이미지 위를 **끌어서** 그리거나, 레인 자리를 **클릭**하면 같은 크기로 추가됩니다')} /></span>
        <span>{tr('자동:')} <button className="btn sm primary" onClick={() => autoDetectLanes(gel.id)}><Icon name="wand" size={13} />{tr('레인 검출 (Auto)')}</button></span>
        <span className="howto-note">{tr('자동은 레인을 놓칠 수 있어요. 빠진 레인은 클릭하거나 끌어서 직접 그려 주세요.')}</span>
      </li>
      <li>
        <b>{tr('위치·폭 맞추기')}</b>
        <span>{tr('레인을 끌면 이동, 테두리를 끌면 크기 조절')}</span>
      </li>
      <li>
        <b>{tr('샘플 이름 적기')}</b>
        <span>{tr('아래 표에 적거나 엑셀에서 붙여넣기')}</span>
      </li>
    </ol>
  );

  if (!gel.lanes.length) return howTo;
  return (
    <>
      {howTo}
      {ref && (
        <>
          <NumberSlider label={tr('레인 폭')} unit="px" min={4} max={Math.max(40, Math.round(gel.sourceWidth / 3))} step={1} value={Math.round(ref.width)}
            onChange={(v) => up((g) => {
              const r = g.lanes.find((l) => l.id === ref.id);
              if (!r) return;
              r.width = v;
              if (ui.syncLaneSize) syncLaneBoxes(g.lanes, r);
            }, 'laneWidth')} />
          <label className="check" style={{ marginBottom: 10 }}><input type="checkbox" checked={ui.syncLaneSize} onChange={(e) => {
            setUi({ syncLaneSize: e.target.checked });
            // 켜는 순간 선택한 레인(없으면 첫 레인)에 크기를 맞춘다
            if (e.target.checked) up((g) => { const r = g.lanes.find((l) => l.id === ref.id); if (r) syncLaneBoxes(g.lanes, r); }, 'laneSync');
          }} />{tr('모든 레인 크기를 같게')}</label>
        </>
      )}
      <NumberSlider label={tr('양옆 가장자리 제외')} unit={tr('% 폭')} min={0} max={40} step={1} value={gel.profile.edgeTrimPct}
        help={tr('밴드 양끝의 번짐을 빼고 가운데만 잽니다 (점선 안쪽).')}
        onChange={(v) => up((g) => { g.profile.edgeTrimPct = v; }, 'trim')} />
      <div className="field">
        <div className="label"><span>{tr('레인 폭 방향 값 합치기')}<Help>{gel.profile.aggregate === 'mean'
          ? tr('평균: 가로 한 줄의 픽셀 값을 평균합니다. 일반적으로 이걸 씁니다.')
          : tr('중앙값: 가로 한 줄에서 가운데 값을 씁니다. 먼지·반점처럼 튀는 픽셀에 덜 흔들립니다.')}</Help></span></div>
        <Seg value={gel.profile.aggregate} onChange={(v) => up((g) => { g.profile.aggregate = v; })}
          options={[{ value: 'mean', label: tr('평균') }, { value: 'median', label: tr('중앙값') }]} />
      </div>

      <div className="subhead" style={{ display: 'flex', alignItems: 'center' }}>
        <span style={{ flex: 1 }}>{tr('샘플 이름')}</span>
        <button className="btn ghost sm" onClick={() => setPasteOpen((o) => !o)} title={tr('엑셀에서 한 열을 복사해 붙여넣기')}>{tr('엑셀에서 붙여넣기')}</button>
      </div>
      {pasteOpen && (
        <div className="field">
          <textarea rows={4} placeholder={tr('샘플 이름 열을 복사해 붙여넣으세요.\n왼쪽 레인부터 차례로 채웁니다.')} value={pasteText} onChange={(e) => setPasteText(e.target.value)} />
          <div className="btn-row">
            <button className="btn sm primary" onClick={() => {
              const names = pasteText.split(/\r?\n|\t/).map((s) => s.trim()).filter(Boolean);
              up((g) => { g.lanes.forEach((l, i) => { if (names[i] != null) l.sample = names[i]; }); });
              setPasteOpen(false); setPasteText('');
            }}>{tr('적용')}</button>
          </div>
        </div>
      )}
      <table className="tbl">
        <thead><tr><th>#</th><th>{tr('샘플')}</th><th title={tr('분석에서 제외')}>{tr('제외')}</th><th /></tr></thead>
        <tbody>
          {gel.lanes.map((l, i) => (
            <tr key={l.id} className={l.id === ui.selectedLaneId ? 'sel' : ''} onClick={() => setUi({ selectedLaneId: l.id, selectedBandId: null })}>
              <td className="num">{i + 1}</td>
              <td><input type="text" value={l.sample} onChange={(e) => up((g) => { const x = g.lanes.find((q) => q.id === l.id); if (x) x.sample = e.target.value; }, `sample-${l.id}`)} /></td>
              <td><input type="checkbox" checked={l.excluded} onChange={(e) => up((g) => { const x = g.lanes.find((q) => q.id === l.id); if (x) x.excluded = e.target.checked; })} /></td>
              <td><button className="btn ghost sm icon" title={tr('레인 삭제')} onClick={(e) => { e.stopPropagation(); up((g) => { g.lanes = g.lanes.filter((q) => q.id !== l.id); }); }}><Icon name="trash" size={13} /></button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className="hint" style={{ marginTop: 6 }}>{tr('같은 샘플 이름은 다른 이미지에 있어도 같은 샘플로 봅니다.')}</div>

      {others.length > 0 && (
        <div style={{ marginTop: 10 }}>
          <Menu align="left" button={(_, t) => <button className="btn sm" onClick={t}><Icon name="copy" size={14} />{tr('레인 배치를 다른 이미지로 복사')}</button>}>
            {(close) => others.map((g) => (
              <button key={g.id} onClick={() => { copyLanesToGel(gel.id, g.id); close(); }}>{g.name} <span className="hint">{tr('({n}개 → 덮어쓰기)', { n: g.lanes.length })}</span></button>
            ))}
          </Menu>
        </div>
      )}
    </>
  );
}

// ---------------- ④ 베이스라인 ----------------

function BaselineSection({ gel, project }: { gel: Gel; project: Project }) {
  const up = useGelUpdate(gel.id);
  const update = useApp((s) => s.update);
  const toast = useApp((s) => s.toast);
  const ui = useApp((s) => s.ui);
  const lane = gel.lanes.find((l) => l.id === ui.selectedLaneId) ?? null;

  // 베이스라인은 이 겔(이미지) 전체에 적용한다. 예전 프로젝트에 남은 레인별 설정은 바꾸는 순간 겔 설정으로 합친다
  const spec: BaselineSpec = gel.baseline;
  const def = BASELINE_MAP[spec.method];
  const overrides = gel.lanes.filter((l) => l.baseline).length;
  // % 레인 길이를 px로 바꿔 보여주기 위한 기준 길이
  const laneLen = Math.round(((lane ?? gel.lanes[0])?.bottom ?? 0) - ((lane ?? gel.lanes[0])?.top ?? 0));

  const setSpec = (fn: (s: BaselineSpec) => BaselineSpec, key?: string) => {
    up((g) => {
      g.baseline = fn(cloneSpec(g.baseline));
      for (const l of g.lanes) l.baseline = null;
    }, key);
  };

  const visible = VISIBLE_BASELINES.includes(spec.method) ? VISIBLE_BASELINES : [...VISIBLE_BASELINES, spec.method];
  const groups = (Object.keys(GROUP_LABELS) as BaselineGroup[]).filter((g) => BASELINES.some((b) => b.group === g && visible.includes(b.method)));
  return (
    <>
      <div className="field">
        <div className="label"><span>{tr('방법')}<Help>
          <p style={{ margin: '0 0 6px' }}><b>{def.label}</b>: {def.summary}</p>
          <p style={{ margin: '0 0 6px' }}><b>{tr('이럴 때:')}</b> {def.when}</p>
          {def.caution && <p style={{ margin: '0 0 6px' }}><b>{tr('주의:')}</b> {def.caution}</p>}
          {spec.method === 'manual' && <p style={{ margin: '0 0 6px' }}>{tr('그래프에서 각 밴드 양 끝의 동그라미를 끌어 시작·끝 위치와 바닥 높이를 정하고, 오른쪽 클릭하면 그 점은 자동(골짜기)으로 돌아갑니다.')}</p>}
          <p style={{ margin: 0, color: 'var(--text-3)' }}>{tr('바닥선(주황 점선) 위의 넓이가 밴드 값이 됩니다. 이 이미지의 모든 레인에 같은 방법을 씁니다.')}</p>
        </Help></span></div>
        <select value={spec.method} onChange={(e) => {
          const m = e.target.value as BaselineMethod;
          setSpec((s) => makeSpec(m, s));
        }}>
          {groups.map((grp) => (
            <optgroup key={grp} label={GROUP_LABELS[grp]}>
              {BASELINES.filter((b) => b.group === grp && visible.includes(b.method)).map((b) => <option key={b.method} value={b.method}>{b.label}</option>)}
            </optgroup>
          ))}
        </select>
      </div>

      {def.params.map((pd) => {
        const v = spec.params[pd.key] ?? pd.default;
        if (pd.options) {
          return (
            <div className="field" key={pd.key}>
              <div className="label"><span>{pd.label}{pd.hint && <Help>{pd.hint}</Help>}</span></div>
              <select value={v} onChange={(e) => {
                const nv = Number(e.target.value);
                setSpec((s) => ({ ...s, params: { ...s.params, [pd.key]: nv } }));
              }}>
                {pd.options.map((o) => <option key={o.value} value={o.value}>{o.label}</option>)}
              </select>
            </div>
          );
        }
        const isPct = pd.unit === UNIT_LANE_PCT;
        const unit = isPct && laneLen > 0 ? tr('% 레인 길이 ≈ {px} px', { px: Math.round((v / 100) * laneLen) }) : pd.unit;
        return (
          <NumberSlider key={pd.key} label={pd.label} unit={unit} min={pd.min} max={pd.max} step={pd.step} value={v} help={pd.hint}
            onChange={(nv) => setSpec((s) => ({ ...s, params: { ...s.params, [pd.key]: nv } }), `bl-${pd.key}`)} />
        );
      })}

      {overrides > 0 && (
        <div className="hint">{tr('예전에 레인 {n}개를 따로 설정해 두었습니다. 위 설정을 바꾸면 모든 레인이 이 설정으로 합쳐집니다.', { n: overrides })} <a href="#" onClick={(e) => { e.preventDefault(); up((g) => { for (const l of g.lanes) l.baseline = null; }); }}>{tr('지금 합치기')}</a></div>
      )}
      <div className="field" style={{ marginTop: 6 }}>
        <div className="label"><span>{tr('바닥선이 그래프보다 높은 곳')}<Help>
          <p style={{ margin: '0 0 6px' }}><Rich text={tr('바닥선(주황 점선)이 프로파일(검은 선)보다 **위에** 올라간 구간은 "신호 − 바닥선"이 음수가 됩니다. 보통 잡음이나, 바닥선이 밴드 사이 골짜기를 너무 높게 잡았을 때 생깁니다.')} /></p>
          <p style={{ margin: '0 0 6px' }}><Rich text={tr('**0으로 계산 (권장)**: 그 구간을 0으로 보고 면적에 더하지 않습니다.')} /></p>
          <p style={{ margin: '0 0 6px' }}><Rich text={tr('**빼서 계산**: 음수를 그대로 더해 면적이 그만큼 줄어듭니다. 잡음이 위아래로 고르게 섞인 경우 평균적으로 더 정확할 수 있습니다.')} /></p>
          <p style={{ margin: 0 }}>{tr('이런 구간이 넓게 보이면 이 설정보다 먼저 베이스라인 방법이나 반경을 바꿔 보세요.')}</p>
        </Help></span></div>
        <Seg value={project.settings.negative} onChange={(v) => update((d) => { d.settings.negative = v; })}
          options={[{ value: 'clip', label: tr('0으로 계산 (권장)') }, { value: 'allow', label: tr('빼서 계산') }]} />
      </div>
      {project.gels.length > 1 && (
        <div className="btn-row">
          <button className="btn sm" onClick={() => {
            const sp = cloneSpec(spec);
            update((d) => { for (const g of d.gels) { g.baseline = cloneSpec(sp); for (const l of g.lanes) l.baseline = null; } });
            toast({ kind: 'success', text: tr('모든 이미지에 "{name}"을(를) 적용했습니다.', { name: def.label }), action: { label: tr('되돌리기'), run: () => useApp.getState().undo() } });
          }}>{tr('모든 이미지에 같은 베이스라인')}</button>
        </div>
      )}
    </>
  );
}

// ---------------- 3 밴드 ----------------

function BandsSection({ gel, data, project }: { gel: Gel; data: ProcessedGel | null; project: Project }) {
  const up = useGelUpdate(gel.id);
  const ui = useApp((s) => s.ui);
  const setUi = useApp((s) => s.setUi);
  const toast = useApp((s) => s.toast);
  const lane = gel.lanes.find((l) => l.id === ui.selectedLaneId) ?? null;
  const an = lane && data ? analyzeLane(gel, lane, data, project.settings.negative) : null;

  const copyTable = async (all: boolean) => {
    if (!data) return;
    const lanes = all ? gel.lanes : lane ? [lane] : [];
    // 결과 탭의 표 복사와 같은 열 순서. 타깃 칸은 타깃이 지정된 밴드가 있을 때만(타깃 기능은 숨김)
    const tn = (id: string | null) => project.targets.find((t) => t.id === id)?.name ?? '';
    const withTarget = lanes.some((l) => l.bands.some((b) => tn(b.targetId)));
    const header = [tr('레인@col'), tr('샘플'), tr('밴드@col'), ...(withTarget ? [tr('타깃')] : []), tr('면적'), tr('레인 내 비율(%)'), tr('기울기(px)'), 'Volume'];
    const lines = [header.join('\t')];
    for (const l of lanes) {
      const a = analyzeLane(gel, l, data, project.settings.negative);
      l.bands.forEach((b, i) => {
        const m = a.measures[i];
        lines.push([
          gel.lanes.indexOf(l) + 1, l.sample, i + 1, ...(withTarget ? [tn(b.targetId)] : []),
          full(m.area), a.totalArea ? full((m.area / a.totalArea) * 100) : 0, b.tilt ?? 0, full(m.volume),
        ].join('\t'));
      });
    }
    const ok = await copyText(lines.join('\n'));
    toast(ok
      ? { kind: 'success', text: all ? tr('모든 레인의 밴드 {n}개를 복사했습니다. 엑셀에 붙여넣으세요.', { n: lines.length - 1 }) : tr('선택된 레인의 밴드 {n}개를 복사했습니다. 엑셀에 붙여넣으세요.', { n: lines.length - 1 }) }
      : { kind: 'error', text: tr('브라우저가 복사를 막았습니다. 결과 탭의 엑셀 내보내기를 이용하세요.') });
  };

  return (
    <>
      {lane && an ? (
        <>
          <div className="subhead" style={{ display: 'flex', alignItems: 'center', marginTop: 0 }}>
            <span style={{ flex: 1 }}>{tr('레인 {n}', { n: gel.lanes.indexOf(lane) + 1 })} · {lane.sample || tr('샘플 이름 없음')}</span>
          </div>
          {lane.bands.length ? (
            <table className="tbl band-table">
              <thead><tr><th>#</th><th className="num" title={tr('밴드가 비스듬한 정도 (왼쪽 끝과 오른쪽 끝의 높이 차, px)')}>{tr('기울기')}</th><th className="num">{tr('면적')}</th><th className="num" title={tr('그 레인의 모든 밴드 면적 합 = 100%')}>{tr('레인 내 비율@short')}</th></tr></thead>
              <tbody>
                {lane.bands.map((b, i) => {
                  const m = an.measures[i];
                  const color = project.targets.find((t) => t.id === b.targetId)?.color ?? BAND_DEFAULT_COLOR;
                  return (
                    <tr key={b.id} className={`click ${b.id === ui.selectedBandId ? 'sel' : ''}`} onClick={() => setUi({ selectedBandId: b.id })}>
                      <td className="num"><span className="dot" style={{ background: color, marginRight: 5 }} />{i + 1}</td>
                      <td className="num" style={{ width: 70 }}>
                        <input type="number" step={0.5} value={b.tilt ?? 0} style={{ textAlign: 'right' }}
                          onClick={(e) => e.stopPropagation()}
                          onChange={(e) => {
                            const v = Number(e.target.value) || 0;
                            up((g) => { const bb = g.lanes.find((l) => l.id === lane.id)?.bands.find((q) => q.id === b.id); if (bb) bb.tilt = v; }, `tilt-${b.id}`);
                          }} />
                      </td>
                      <td className="num big" title={`Volume ${fmtArea(m.volume)}`}>
                        {fmtArea(m.area)}
                        {m.saturatedPixels > 0 && <span className="badge warn" style={{ marginLeft: 4 }} title={tr('포화 픽셀 {n}', { n: m.saturatedPixels })}>{tr('포화')}</span>}
                      </td>
                      <td className="num big">{fmtPct(an.totalArea ? (m.area / an.totalArea) * 100 : 0)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <div className="hint"><Rich text={tr('밴드가 없습니다. 위쪽의 **밴드 검출 (Auto)**을 누르거나, 레인 안에서 위아래로 끌어 밴드를 그리세요.')} /></div>
          )}
          <div className="btn-row" style={{ marginTop: 8 }}>
            <button className="btn sm primary" disabled={!lane.bands.length} onClick={() => copyTable(false)} title={tr('선택한 레인의 밴드 표를 엑셀에 붙여넣을 수 있게 복사')}><Icon name="copy" size={14} />{tr('선택된 레인 복사')}</button>
            <button className="btn sm" onClick={() => copyTable(true)} title={tr('이 이미지의 모든 레인 밴드를 한 번에 복사')}><Icon name="table" size={14} />{tr('레인 전체 복사')}</button>
          </div>
        </>
      ) : (
        <div className="hint">{tr('레인을 고르면 그 레인의 밴드가 표시됩니다.')}</div>
      )}


      {project.gels.length > 1 && (
        <div style={{ marginTop: 12 }}>
          <button className="btn sm" onClick={() => copySettingsToAll(gel.id)}><Icon name="copy" size={14} />{tr('이 이미지의 처리 설정을 모든 이미지에 복사')}</button>
        </div>
      )}
    </>
  );
}

/** 복사용 값: 반올림하지 않은 전체 자릿수 (화면 표시만 소수점 셋째 자리) */
const full = (v: number) => (Number.isFinite(v) ? v : '');

/**
 * 밴드 자동 검출 민감도. 가운데 도구막대의 "밴드 검출 (Auto)" 옆 ▾ 를 누르면 나온다.
 * 검출 버튼 바로 옆에 두어, 민감도를 바꾸고 곧바로 다시 검출해 볼 수 있게 한다.
 */
export function BandDetectSettings({ gel, onDetect }: { gel: Gel; onDetect: () => void }) {
  const up = useGelUpdate(gel.id);
  const det = gel.detection;
  return (
    <div className="det-pop">
      <div className="det-pop-title">{tr('밴드 자동 검출 설정')}</div>
      <NumberSlider label={tr('작은 밴드도 찾기')} unit={tr('% 가장 큰 밴드')} min={0.5} max={50} step={0.5} value={det.minProminencePct}
        help={tr('가장 큰 밴드 높이의 몇 % 이상인 봉우리를 밴드로 볼지 정합니다. 값이 작을수록 흐린 밴드까지 찾고, 클수록 진한 밴드만 찾습니다.')}
        onChange={(v) => up((g) => { g.detection.minProminencePct = v; }, 'det-prom')} />
      <NumberSlider label={tr('밴드 경계')} unit={tr('% 봉우리 높이')} min={0} max={50} step={0.5} value={det.edgePct}
        help={tr('봉우리에서 내려오다가 신호가 봉우리 높이의 이 비율 아래로 떨어지는 곳을 밴드의 위·아래 끝으로 봅니다. 값이 작을수록 밴드 구간이 넓어집니다.')}
        onChange={(v) => up((g) => { g.detection.edgePct = v; }, 'det-edge')} />
      <button className="btn primary" style={{ width: '100%', marginTop: 4 }} disabled={!gel.lanes.length} onClick={onDetect}>
        <Icon name="sparkle" size={15} />{tr('이 설정으로 밴드 검출 (Auto)')}
      </button>
      <p className="det-pop-note">{tr('다시 검출하면 지금 밴드가 새로 찾은 밴드로 바뀝니다 (Ctrl+Z로 되돌리기).')}</p>
    </div>
  );
}

// i18n-ignore-start (숨긴 타깃 기능: 다시 켤 때 번역)
/** 4 타깃 (선택) 설명. 타깃 카드는 2026-12-04 사용자 요청으로 숨김(코드는 다시 켤 때를 위해 남김) */
export const TARGET_HELP = (
  <>
    <p style={{ margin: '0 0 6px' }}><b>타깃</b>은 밴드에 붙이는 단백질 이름입니다 (예: p-ERK, GAPDH). 쓰지 않아도 밴드 면적은 그대로 측정됩니다.</p>
    <p style={{ margin: '0 0 6px' }}>타깃을 붙이면 <b>④ 결과</b>에서 같은 샘플 이름끼리 묶어 타깃별 <b>평균 ± 표준편차</b>를 보여 주고, <b>기준 샘플(예: control)을 1로 둔 상대값(ratio)</b>과 막대그래프를 그립니다.</p>
    <p style={{ margin: 0 }}>순서: + 타깃으로 이름 만들기 → 밴드 고르기 → 타깃 누르기 → ④ 결과에서 기준 샘플 고르기.</p>
  </>
);

/** 4 타깃 (선택): 밴드에 단백질 이름을 붙인다. 결과 탭의 샘플별 요약·상대값에 쓰인다 */
export function TargetsSection({ gel, project }: { gel: Gel; project: Project }) {
  const up = useGelUpdate(gel.id);
  const update = useApp((s) => s.update);
  const ui = useApp((s) => s.ui);
  const toast = useApp((s) => s.toast);
  const lane = gel.lanes.find((l) => l.id === ui.selectedLaneId) ?? null;
  const selBand = lane?.bands.find((b) => b.id === ui.selectedBandId) ?? null;
  const [renaming, setRenaming] = useState<string | null>(null);

  /** 선택한 밴드와 같은 높이(레인 길이의 4% 이내)의 밴드에 모두 타깃을 지정 */
  const assignTarget = (targetId: string | null) => {
    if (!lane || !selBand) {
      toast({ kind: 'info', text: '먼저 이미지의 밴드, 아래 그래프의 봉우리, 또는 3 밴드 표에서 밴드를 하나 고르세요.' });
      return;
    }
    const rf = (selBand.start + selBand.end) / 2 / (lane.bottom - lane.top);
    let count = 0;
    up((g) => {
      for (const l of g.lanes) {
        const len = l.bottom - l.top;
        let best: { d: number; id: string } | null = null;
        for (const b of l.bands) {
          const dd = Math.abs((b.start + b.end) / 2 / len - rf);
          if (b.id === selBand.id) { best = { d: -1, id: b.id }; break; }
          if (dd < 0.04 && (!best || dd < best.d)) best = { d: dd, id: b.id };
        }
        const b = best && l.bands.find((q) => q.id === best!.id);
        if (b) { b.targetId = targetId; count++; }
      }
    });
    const name = project.targets.find((t) => t.id === targetId)?.name ?? '없음';
    toast({ kind: 'success', text: `같은 높이의 밴드 ${count}개를 "${name}"(으)로 지정했습니다.` });
  };

  return (
    <>
      <div className="subhead" style={{ marginTop: 0 }}>타깃 (단백질 이름)<Help><b>+ 타깃</b>을 누르면 새 타깃이 생기고 바로 이름을 적을 수 있습니다 (예: p-ERK, GAPDH). 이름을 바꾸려면 타깃을 <b>두 번 클릭</b>하세요. 타깃 옆 ×는 타깃을 지웁니다(밴드의 지정도 함께 풀림).</Help></div>
      <div className="btn-row" style={{ marginBottom: 4 }}>
        {project.targets.map((t) => (
          renaming === t.id ? (
            <input key={t.id} type="text" autoFocus defaultValue={t.name} style={{ width: 110, height: 26 }}
              onBlur={(e) => { const v = e.target.value.trim(); if (v) update((d) => { const x = d.targets.find((q) => q.id === t.id); if (x) x.name = v; }); setRenaming(null); }}
              onKeyDown={(e) => { if (e.key === 'Enter') (e.target as HTMLInputElement).blur(); if (e.key === 'Escape') setRenaming(null); }} />
          ) : (
            <span key={t.id} className={`target-chip ${selBand?.targetId === t.id ? 'on' : ''}`}>
              <button className="chip-main" onClick={() => assignTarget(t.id)} onDoubleClick={() => setRenaming(t.id)} title="누르면 선택한 밴드(와 같은 높이의 밴드)에 지정 · 두 번 눌러 이름 바꾸기">
                <span className="dot" style={{ background: t.color }} />{t.name}
              </button>
              <button className="btn ghost sm icon" title="타깃 삭제" onClick={() => update((d) => {
                d.targets = d.targets.filter((x) => x.id !== t.id);
                for (const g of d.gels) for (const l of g.lanes) for (const b of l.bands) if (b.targetId === t.id) b.targetId = null;
                if (d.settings.loadingControlId === t.id) d.settings.loadingControlId = null;
              })}><Icon name="x" size={11} /></button>
            </span>
          )
        ))}
        <button className="btn sm" onClick={() => { const t = newTarget(project.targets); update((d) => { d.targets.push(t); }); setRenaming(t.id); }}><Icon name="plus" size={14} />타깃</button>
        {selBand?.targetId && <button className="btn ghost sm" onClick={() => assignTarget(null)}>지정 해제</button>}
      </div>
      <div className="hint">타깃 지정 방법<Help>1. 밴드를 고릅니다: 이미지의 밴드, 아래 그래프의 봉우리, 또는 3 밴드 표의 줄을 누르세요.<br />2. 위의 타깃을 누르면 그 밴드와 <b>같은 높이의 밴드(모든 레인)</b>에 한 번에 지정됩니다.<br />지정을 풀려면 밴드를 고르고 <b>지정 해제</b>를 누르세요.</Help></div>
      <div className="hint" style={{ marginTop: 4 }}>
        {selBand && lane
          ? <>선택한 밴드: 레인 {gel.lanes.indexOf(lane) + 1} · 밴드 {lane.bands.indexOf(selBand) + 1}</>
          : <>먼저 이미지·그래프·표에서 밴드를 하나 고르세요.</>}
      </div>
    </>
  );
}
// i18n-ignore-end

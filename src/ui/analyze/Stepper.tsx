import type { Tool } from '../../state/store';
import { useActiveGel, useApp } from '../../state/store';
import { Icon } from '../common';
import { SPOONBILL_LOGO } from '../spoonbill';
import { tr } from '../../i18n';
import { Rich } from '../Rich';

interface Step { key: Tool | 'results'; title: string; sub: string; next: string }

/** 작업 순서. 위에서부터 차례로 누르면 되도록, 하는 일을 이름과 한 줄 설명으로 보여준다 */
const STEPS: Step[] = [
  { key: 'select', title: tr('이미지 준비'), sub: tr('밴드 색·보정 확인'), next: tr('레인 잡기') },
  { key: 'lane', title: tr('레인'), sub: tr('세로 줄 잡기'), next: tr('밴드 잡기') },
  { key: 'band', title: tr('밴드'), sub: tr('측정 영역 설정'), next: tr('결과 보기') },
  { key: 'results', title: tr('결과'), sub: tr('표·엑셀 내보내기'), next: '' },
];

interface Guide {
  /** 지금 다루는 기능 이름 (왼쪽 패널에서 고른 카드). 없으면 단계 전체 안내 */
  topic?: string;
  now: string;
  ready: boolean;
  tip?: string;
}

interface GuideState {
  step: number;
  lanes: number;
  bands: number;
  /** 왼쪽 패널에서 지금 만지는 기능 묶음 (Block id) */
  block: string | null;
  /** 선택한 밴드 번호(1부터) */
  band: number | null;
  manual: boolean;
  bgOn: boolean;
}

const GRAPH_TIP = tr('아래 그래프: "선택 레인"은 한 레인씩 자세히, "전체 레인 비교"는 모든 레인과 밴드를 한눈에 보여 줘요.');

/**
 * 지금 단계와 왼쪽 패널에서 고른 기능에 맞춰 할 일을 알려 준다.
 * 할 일을 끝냈으면(ready) "다 됐거나 이 기능을 안 쓰면 → 다음"을 함께 보여 준다.
 */
function guideFor(g: GuideState): Guide {
  const { step, lanes, bands, block } = g;
  if (step === 0) {
    if (block === 'polarity') return { topic: tr('밴드 색'), now: tr('이미지에서 밴드가 어두우면 "어두운 밴드", 형광처럼 밝으면 "밝은 밴드"를 고르세요. 측정에만 쓰여서 화면 이미지는 바뀌지 않아요.'), ready: true };
    if (block === 'correction') return { topic: tr('이미지 보정'), now: tr('슬라이더를 움직이면 오른쪽 "보정 후" 이미지가 바로 바뀌어요. 보정이 필요 없으면 그대로 두세요.'), ready: true };
    if (block === 'background') return { topic: tr('배경 제거'), now: g.bgOn ? tr('오른쪽 "보정 후" 이미지에서 배경이 고르게 빠졌는지 보세요. 흐린 밴드가 같이 사라지면 강도를 낮추거나 반경을 키우세요.') : tr('배경 제거는 선택 사항이에요. 보통은 "사용 안 함"으로 두고 ③ 밴드 단계의 베이스라인으로 처리해도 충분해요.'), ready: true };
    return { now: tr('왼쪽에서 밴드 색과 보정을 확인하세요. 오른쪽 "보정 후" 이미지가 바로 바뀝니다.'), ready: true };
  }
  if (step === 1) {
    return lanes > 0
      ? { topic: block === 'lanes' ? tr('레인') : undefined, now: tr('레인 {n}개를 잡았어요. 빠진 레인이 있으면 클릭하거나 끌어서 추가하세요.', { n: lanes }), ready: true, tip: GRAPH_TIP }
      : { now: tr('이미지 위를 클릭하거나 끌어서 레인을 그리세요. "레인 검출 (Auto)"로 자동으로 잡을 수도 있어요 (놓치는 레인이 있을 수 있음).'), ready: false };
  }
  if (!bands) {
    return { now: tr('가운데 위의 "밴드 검출 (Auto)"을 누르세요 (옆의 ▾에서 민감도 조절). 직접 그리려면 레인 안을 위아래로 끌거나, 아래 그래프를 좌우로 끄세요.'), ready: false };
  }
  if (block === 'baseline') {
    return g.manual
      ? { topic: tr('베이스라인 (수동)'), now: tr('아래 그래프에서 밴드 양 끝의 동그라미를 끌어 바닥 높이를 맞추세요. 오른쪽 클릭하면 자동 높이로 돌아가요.'), ready: true }
      : { topic: tr('베이스라인'), now: tr('아래 그래프에서 바닥선(주황 점선)이 밴드 밑을 매끄럽게 지나는지 보세요. 방법·반경을 바꾸면 면적이 바로 다시 계산돼요.'), ready: true };
  }
  if (block === 'background') {
    return { topic: tr('배경 제거'), now: tr('배경 제거는 ① 이미지 준비에서 이미 적용했어요. 밴드와 그래프를 보고 한 번 더 고치고 싶을 때만 조절하세요.') + ' ' + (g.bgOn ? tr('바꾸면 그래프와 면적이 바로 다시 계산돼요. 흐린 밴드가 깎이지 않았는지 확인하세요.') : tr('지금은 사용 안 함이에요. 그래프 바닥이 크게 기울거나 얼룩이 있을 때만 켜 보세요.')), ready: true };
  }
  if (block === 'targets') {
    return g.band != null
      ? { topic: tr('타깃 (선택)'), now: tr('밴드 {n}을(를) 골랐어요. 타깃을 누르면 같은 높이의 밴드(모든 레인)에 이름이 붙어요. 결과에서 샘플별 평균과 기준 샘플 대비 상대값을 볼 수 있어요.', { n: g.band ?? '' }), ready: true }
      : { topic: tr('타깃 (선택)'), now: tr('+ 타깃으로 단백질 이름을 만들고, 이미지·그래프·표에서 밴드를 고른 뒤 타깃을 누르세요. 쓰지 않아도 면적은 그대로 측정돼요.'), ready: true };
  }
  if (block === 'bands' || g.band != null) {
    return g.band != null
      ? { topic: tr('밴드 {n}', { n: g.band ?? '' }), now: tr('이미지에서 양 끝 동그라미로 기울기를, 위아래 테두리로 범위를 맞추세요. 지우려면 Delete.'), ready: true }
      : { topic: tr('밴드'), now: tr('이미지·그래프·표에서 밴드를 고르면 기울기·범위를 다듬을 수 있어요. "선택된 레인 복사", "레인 전체 복사"로 엑셀에 바로 붙여넣을 수 있어요.'), ready: true };
  }
  return { now: tr('밴드 {n}개를 잡았어요. 아래 그래프에서 밴드 범위와 바닥선을 확인하세요.', { n: bands }), ready: true, tip: GRAPH_TIP };
}

export function Stepper() {
  const tab = useApp((s) => s.ui.tab);
  const tool = useApp((s) => s.ui.tool);
  const setTool = useApp((s) => s.setTool);
  const setUi = useApp((s) => s.setUi);
  const gel = useActiveGel();
  const cur = tab === 'results' ? 3 : tool === 'lane' ? 1 : tool === 'band' || tool === 'baseline' ? 2 : 0;
  const lanes = gel?.lanes.length ?? 0;
  const bands = gel?.lanes.reduce((s, l) => s + l.bands.length, 0) ?? 0;
  const block = useApp((s) => s.ui.activeBlock);
  const selLaneId = useApp((s) => s.ui.selectedLaneId);
  const selBandId = useApp((s) => s.ui.selectedBandId);
  const selLane = gel?.lanes.find((l) => l.id === selLaneId);
  const bandIdx = selLane ? selLane.bands.findIndex((b) => b.id === selBandId) : -1;
  const guide = cur < 3 && gel ? guideFor({
    step: cur, lanes, bands, block,
    band: bandIdx >= 0 ? bandIdx + 1 : null,
    manual: gel.baseline.method === 'manual',
    bgOn: gel.background.method !== 'none',
  }) : null;

  const go = (i: number) => {
    if (i === 3) { setUi({ tab: 'results' }); return; }
    setUi({ tab: 'analyze' });
    setTool(STEPS[i].key as Tool);
  };

  return (
    <nav className="stepper" aria-label={tr('작업 순서')}>
      <ol className="steps">
        {STEPS.map((s, i) => {
          const state = i < cur ? 'done' : i === cur ? 'current' : 'todo';
          return (
            <li key={s.key} className="step-item">
              {i > 0 && <span className={`step-line ${i <= cur ? 'on' : ''}`} aria-hidden />}
              <button className={`step ${state}`} onClick={() => go(i)} aria-current={i === cur ? 'step' : undefined}
                title={tr('{n}단계: {title} — {sub}', { n: i + 1, title: s.title, sub: s.sub })}>
                <span className="step-num">{state === 'done' ? <Icon name="check" size={15} /> : i + 1}</span>
                <span className="step-text"><b>{s.title}</b><small>{s.sub}</small></span>
              </button>
            </li>
          );
        })}
      </ol>
      <div className="step-guide">
        {guide && (
          <div className="guide">
            <img className="mascot" src={SPOONBILL_LOGO} alt="" aria-hidden />
            <div key={`${cur}-${guide.topic ?? ''}-${guide.now}`} className={`bubble ${guide.ready ? 'ready' : ''}`} role="status">
              <span className="bubble-now"><b>{guide.topic ? tr('지금: {topic}', { topic: guide.topic }) : tr('지금 할 일')}</b> {guide.now}</span>
              {guide.tip && <span className="bubble-tip">💡 {guide.tip}</span>}
              {guide.ready && (
                <span className="bubble-next">
                  <Rich text={guide.topic ? tr('다 됐거나 이 기능을 쓰지 않으면 → **다음: {next}**를 누르세요', { next: STEPS[cur].next }) : tr('다 됐으면 → **다음: {next}**를 누르세요', { next: STEPS[cur].next })} />
                </span>
              )}
            </div>
          </div>
        )}
        <span className="grow" />
        {cur > 0 && cur < 3 && <button className="btn" onClick={() => go(cur - 1)}>{tr('← 이전')}</button>}
        {cur < 3 && (
          <button className={`btn primary next ${guide?.ready ? 'pulse' : ''}`} onClick={() => go(cur + 1)}>{tr('다음: {next} →', { next: STEPS[cur].next })}</button>
        )}
      </div>
    </nav>
  );
}

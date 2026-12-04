import { useEffect, useMemo, useRef } from 'react';
import type { Gel } from '../../core/types';
import type { ProcessedGel } from '../../engine/engine';
import { BAND_DEFAULT_COLOR, LANE_EXCLUDED, LANE_NORMAL, LANE_SELECTED } from '../colors';
import { useElementSize } from '../common';
import { renderToImageData, sourceFor } from '../render';
import { tr } from '../../i18n';

/**
 * 결과 탭 왼쪽: 측정한 이미지 위에 레인·밴드를 그려 보여 준다 (보기 전용).
 * - 시트에서 고른 줄의 밴드는 파랗게 강조
 * - 필터로 시트에서 빠진 밴드는 흐리게
 * - 이미지의 밴드를 누르면 시트의 그 줄을 고른다
 */
export function ResultImage({ gel, data, visibleBandIds, selectedBandIds, activeBandId, onPick }: {
  gel: Gel;
  data: ProcessedGel | null;
  visibleBandIds: Set<string>;
  selectedBandIds: Set<string>;
  activeBandId: string | null;
  onPick: (bandId: string) => void;
}) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [box, size] = useElementSize<HTMLDivElement>();
  const d = gel.display;
  const source = useMemo(() => (data ? sourceFor(gel, data) : null),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [data, d.min, d.max, d.gamma, d.applyToData, d.smooth, d.smoothApply, gel.preprocess.polarity, gel.background.method]);
  useEffect(() => {
    const c = canvas.current;
    if (!c || !source) return;
    c.width = source.width;
    c.height = source.height;
    c.getContext('2d')!.putImageData(renderToImageData(source), 0, 0);
  }, [source]);

  if (!data) return <div className="rimg-box"><div className="center-msg">{tr('이미지 처리 중…')}</div></div>;
  const W = data.width, H = data.height;
  // 화면 1px이 이미지에서 몇 px인지 (글자 크기를 화면 기준으로 맞추기 위해)
  const scale = size.width && size.height ? Math.min(size.width / W, size.height / H) : 1;
  const px = (v: number) => v / scale;

  return (
    <div className="rimg-box" ref={box}>
      <canvas ref={canvas} className="rimg-canvas" />
      <svg className="rimg-svg" viewBox={`0 0 ${W} ${H}`} preserveAspectRatio="xMidYMid meet">
        {gel.lanes.map((lane, li) => {
          const x = lane.cx - lane.width / 2, xr = x + lane.width;
          const laneSel = lane.bands.some((b) => selectedBandIds.has(b.id));
          const color = lane.excluded ? LANE_EXCLUDED : laneSel ? LANE_SELECTED : LANE_NORMAL;
          return (
            <g key={lane.id}>
              <rect x={x} y={lane.top} width={lane.width} height={lane.bottom - lane.top} fill="none"
                stroke={color} strokeWidth={laneSel ? 2.2 : 1.2} vectorEffect="non-scaling-stroke" strokeDasharray={lane.excluded ? '4 3' : undefined} />
              <text x={lane.cx} y={lane.top - px(6)} fontSize={px(12)} textAnchor="middle" fill={color} fontWeight={700}
                stroke="rgba(255,255,255,0.9)" strokeWidth={px(2.5)} style={{ paintOrder: 'stroke' }}>{li + 1}</text>
              {lane.bands.map((b) => {
                const y0 = Math.round(lane.top) + b.start, y1 = Math.round(lane.top) + b.end + 1;
                const dy = (b.tilt ?? 0) / 2;
                const sel = selectedBandIds.has(b.id);
                const active = b.id === activeBandId;
                const shown = visibleBandIds.has(b.id);
                const c = sel ? LANE_SELECTED : BAND_DEFAULT_COLOR;
                return (
                  <polygon key={b.id} points={`${x},${y0 - dy} ${xr},${y0 + dy} ${xr},${y1 + dy} ${x},${y1 - dy}`}
                    fill={c} fillOpacity={sel ? 0.32 : shown ? 0.12 : 0.03}
                    stroke={c} strokeOpacity={shown || sel ? 0.95 : 0.3} strokeWidth={active ? 3 : sel ? 2.2 : 1.2} vectorEffect="non-scaling-stroke"
                    style={{ cursor: shown ? 'pointer' : 'default' }} pointerEvents={shown ? 'all' : 'none'}
                    onMouseDown={(e) => { e.preventDefault(); onPick(b.id); }}>
                    <title>{`${tr('레인 {n}', { n: li + 1 })} · ${tr('밴드 {n}', { n: lane.bands.indexOf(b) + 1 })}`}</title>
                  </polygon>
                );
              })}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { Gel, Lane } from '../../core/types';
import { laneColumns } from '../../core/profile';
import type { ProcessedGel } from '../../engine/engine';
import type { GelStatus } from '../../engine/engine';
import { newBand, newLane, syncLaneBoxes } from '../../state/project';
import { findGel, useApp } from '../../state/store';
import { renderToImageData, sourceFor, fmt } from '../render';
import { Icon, useElementSize } from '../common';
import { BAND_DEFAULT_COLOR, DRAFT, LANE_EXCLUDED, LANE_NORMAL, LANE_SELECTED } from '../colors';
import { tr } from '../../i18n';
import { Rich } from '../Rich';

interface View { scale: number; tx: number; ty: number }

const PAN_LEARNED_KEY = 'densi:pan-learned';

/** 오른쪽 버튼이 강조된 마우스 그림 */
function MouseIcon() {
  return (
    <svg width="30" height="40" viewBox="0 0 30 40" aria-hidden>
      <rect x="2" y="2" width="26" height="36" rx="13" fill="#fff" stroke="#1b2a4a" strokeWidth="2" />
      <path d="M15 2 V17 H28 V15 A13 13 0 0 0 15 2 Z" fill="#f5b400" stroke="#1b2a4a" strokeWidth="2" strokeLinejoin="round" />
      <line x1="2" y1="17" x2="15" y2="17" stroke="#1b2a4a" strokeWidth="2" />
    </svg>
  );
}

type Drag =
  | { kind: 'pan'; sx: number; sy: number; tx: number; ty: number }
  | { kind: 'move-lane'; laneId: string; ix: number; iy: number; orig: Lane; moved: boolean }
  | { kind: 'edge'; laneId: string; edge: 'l' | 'r' | 't' | 'b'; orig: Lane; ix: number; iy: number }
  | { kind: 'new-lane'; ix: number; iy: number; cx: number; cy: number }
  | { kind: 'new-band'; laneId: string; iy: number; cy: number }
  | { kind: 'band-edge'; laneId: string; bandId: string; edge: 's' | 'e' }
  | { kind: 'move-band'; laneId: string; bandId: string; iy: number; orig: { start: number; end: number }; moved: boolean }
  | { kind: 'band-tilt'; laneId: string; bandId: string; side: -1 | 1; iy: number; orig: number };

export function ImageView({ gel, data, status }: { gel: Gel; data: ProcessedGel | null; status: GelStatus }) {
  const ui = useApp((s) => s.ui);
  const targets = useApp((s) => s.project.targets);
  const update = useApp((s) => s.update);
  const setUi = useApp((s) => s.setUi);
  const [wrapRef, size] = useElementSize<HTMLDivElement>();
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [view, setView] = useState<View>({ scale: 1, tx: 0, ty: 0 });
  const fittedFor = useRef<string>('');
  const [drag, setDrag] = useState<Drag | null>(null);
  const [hover, setHover] = useState<{ x: number; y: number } | null>(null);
  const [space, setSpace] = useState(false);
  // 확대했을 때 "오른쪽 버튼으로 화면 이동" 안내. 한 번 이동해 보면 이 브라우저 창에서는 다시 띄우지 않는다
  const [panLearned, setPanLearned] = useState(() => sessionStorage.getItem(PAN_LEARNED_KEY) === '1');
  const imageDataRef = useRef<ImageData | undefined>(undefined);

  const fit = useCallback(() => {
    if (!data || !size.width || !size.height) return;
    const pad = 28;
    const s = Math.min((size.width - pad * 2) / data.width, (size.height - pad * 2) / data.height);
    const scale = Math.max(0.02, s);
    setView({ scale, tx: (size.width - data.width * scale) / 2, ty: (size.height - data.height * scale) / 2 });
  }, [data, size.width, size.height]);

  // 사용자가 직접 확대·이동하기 전에는 화면 크기가 바뀔 때마다(그래프 높이 조절, 창 크기 변경) 다시 맞춘다
  const userMoved = useRef(false);
  useLayoutEffect(() => {
    const k = `${gel.id}|${data?.width}x${data?.height}`;
    if (data && size.width && fittedFor.current !== k) {
      fittedFor.current = k;
      userMoved.current = false;
      fit();
    } else if (data && size.width && !userMoved.current) {
      fit();
    }
  }, [gel.id, data, size.width, size.height, fit]);

  // 이미지 렌더
  useEffect(() => {
    const c = canvasRef.current;
    if (!c || !data) return;
    const id = requestAnimationFrame(() => {
      if (c.width !== data.width || c.height !== data.height) { c.width = data.width; c.height = data.height; }
      const img = renderToImageData(sourceFor(gel, data, 'corrected'), imageDataRef.current);
      imageDataRef.current = img;
      c.getContext('2d')!.putImageData(img, 0, 0);
    });
    return () => cancelAnimationFrame(id);
  }, [data, gel.display, gel.preprocess.polarity]);

  useEffect(() => {
    const down = (e: KeyboardEvent) => {
      const typing = e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement || e.target instanceof HTMLSelectElement;
      if (typing) return;
      if (e.code === 'Space') { setSpace(true); e.preventDefault(); }
    };
    const up = (e: KeyboardEvent) => { if (e.code === 'Space') setSpace(false); };
    window.addEventListener('keydown', down);
    window.addEventListener('keyup', up);
    const onFit = () => { userMoved.current = false; fit(); };
    window.addEventListener('densi:fit', onFit);
    return () => { window.removeEventListener('keydown', down); window.removeEventListener('keyup', up); window.removeEventListener('densi:fit', onFit); };
  }, [fit]);

  const toImage = (e: { clientX: number; clientY: number }) => {
    const r = wrapRef.current!.getBoundingClientRect();
    return { x: (e.clientX - r.left - view.tx) / view.scale, y: (e.clientY - r.top - view.ty) / view.scale };
  };

  const onWheel = (e: React.WheelEvent) => {
    userMoved.current = true;
    const r = wrapRef.current!.getBoundingClientRect();
    const mx = e.clientX - r.left, my = e.clientY - r.top;
    const factor = Math.exp(-e.deltaY * 0.0015);
    setView((v) => {
      const scale = Math.min(40, Math.max(0.02, v.scale * factor));
      const k = scale / v.scale;
      return { scale, tx: mx - (mx - v.tx) * k, ty: my - (my - v.ty) * k };
    });
  };

  const zoomBy = (f: number) => {
    userMoved.current = true;
    setView((v) => {
      const mx = size.width / 2, my = size.height / 2;
      const scale = Math.min(40, Math.max(0.02, v.scale * f));
      const k = scale / v.scale;
      return { scale, tx: mx - (mx - v.tx) * k, ty: my - (my - v.ty) * k };
    });
  };

  const selectLane = (laneId: string | null, bandId: string | null = null) => setUi({ selectedLaneId: laneId, selectedBandId: bandId });

  const onPointerDown = (e: React.PointerEvent) => {
    if (!data) return;
    // 이미지 위에 떠 있는 버튼·안내창은 그대로 클릭되게 둔다
    // (여기서 포인터를 캡처해 버리면 그 위의 버튼이 클릭 이벤트를 받지 못한다)
    if ((e.target as Element).closest('.hud, .view-controls, .pan-hint')) return;
    e.preventDefault(); // 드래그 중 글자 선택이 시작되지 않게
    (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    const p = toImage(e);
    const t = e.target as Element;
    const kind = t.getAttribute('data-kind');
    const laneId = t.getAttribute('data-lane');
    const lane = gel.lanes.find((l) => l.id === laneId);

    if (e.button === 1 || e.button === 2 || space) {
      setDrag({ kind: 'pan', sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty });
      return;
    }
    if (kind === 'band-tilt' && lane) {
      const bandId = t.getAttribute('data-band')!;
      const band = lane.bands.find((b) => b.id === bandId);
      selectLane(lane.id, bandId);
      setDrag({ kind: 'band-tilt', laneId: lane.id, bandId, side: Number(t.getAttribute('data-side')) as -1 | 1, iy: p.y, orig: band?.tilt ?? 0 });
      return;
    }
    if (kind === 'band-edge' && lane) {
      const bandId = t.getAttribute('data-band')!;
      selectLane(lane.id, bandId);
      setDrag({ kind: 'band-edge', laneId: lane.id, bandId, edge: t.getAttribute('data-edge') as 's' | 'e' });
      return;
    }
    // 이미 있는 밴드는 어느 도구에서든 바로 끌어서 위아래로 옮긴다
    if (kind === 'band' && lane) {
      const bandId = t.getAttribute('data-band')!;
      const band = lane.bands.find((b) => b.id === bandId);
      selectLane(lane.id, bandId);
      if (band) setDrag({ kind: 'move-band', laneId: lane.id, bandId, iy: p.y, orig: { start: band.start, end: band.end }, moved: false });
      return;
    }
    // 레인 가장자리: 상하좌우로 크기 조절 (선택 도구, 레인 도구 모두)
    if (kind?.startsWith('edge-') && lane) {
      selectLane(lane.id);
      setDrag({ kind: 'edge', laneId: lane.id, edge: kind.slice(5) as 'l' | 'r' | 't' | 'b', orig: lane, ix: p.x, iy: p.y });
      return;
    }
    if (ui.tool === 'band' && lane) {
      selectLane(lane.id);
      setDrag({ kind: 'new-band', laneId: lane.id, iy: p.y, cy: p.y });
      return;
    }
    // 레인 몸통: 어느 도구에서든 바로 끌어서 옮긴다 (레인을 그린 뒤 도구를 바꿀 필요 없음)
    if (kind === 'lane' && lane) {
      selectLane(lane.id);
      setDrag({ kind: 'move-lane', laneId: lane.id, ix: p.x, iy: p.y, orig: lane, moved: false });
      return;
    }
    if (ui.tool === 'lane') {
      setDrag({ kind: 'new-lane', ix: p.x, iy: p.y, cx: p.x, cy: p.y });
      return;
    }
    selectLane(null);
    setDrag({ kind: 'pan', sx: e.clientX, sy: e.clientY, tx: view.tx, ty: view.ty });
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const p = toImage(e);
    if (data && p.x >= 0 && p.y >= 0 && p.x < data.width && p.y < data.height) setHover(p); else setHover(null);
    if (!drag || !data) return;
    const clampX = (v: number) => Math.max(0, Math.min(data.width, v));
    const clampY = (v: number) => Math.max(0, Math.min(data.height, v));
    switch (drag.kind) {
      case 'pan':
        userMoved.current = true;
        setView((v) => ({ ...v, tx: drag.tx + e.clientX - drag.sx, ty: drag.ty + e.clientY - drag.sy }));
        if (!panLearned && Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > 30) {
          sessionStorage.setItem(PAN_LEARNED_KEY, '1');
          setPanLearned(true);
        }
        break;
      case 'move-lane': {
        const dx = p.x - drag.ix, dy = p.y - drag.iy;
        if (!drag.moved && Math.hypot(dx, dy) * view.scale < 3) return;
        if (!drag.moved) setDrag({ ...drag, moved: true });
        // Shift를 누르면 세로 이동 없이 가로로만
        const oy = e.shiftKey ? 0 : dy;
        update((d) => {
          const l = findGel(d, gel.id)?.lanes.find((x) => x.id === drag.laneId);
          if (!l) return;
          l.cx = clampX(drag.orig.cx + dx);
          const h = drag.orig.bottom - drag.orig.top;
          l.top = Math.max(0, Math.min(data.height - h, drag.orig.top + oy));
          l.bottom = l.top + h;
          // 크기를 같게 할 때는 위아래 위치도 함께 움직여 모든 레인의 위·아래 끝을 맞춘다
          const g = findGel(d, gel.id);
          if (g && ui.syncLaneSize) syncLaneBoxes(g.lanes, l);
        }, `lane-move-${drag.laneId}`);
        break;
      }
      case 'edge': {
        const o = drag.orig;
        update((d) => {
          const g = findGel(d, gel.id);
          if (!g) return;
          const self = g.lanes.find((x) => x.id === drag.laneId);
          if (!self) return;
          if (drag.edge === 'l' || drag.edge === 'r') {
            // 끌고 있는 쪽 가장자리만 움직이고 반대쪽은 고정
            const left0 = o.cx - o.width / 2, right0 = o.cx + o.width / 2;
            const left = drag.edge === 'l' ? Math.min(clampX(p.x), right0 - 4) : left0;
            const right = drag.edge === 'r' ? Math.max(clampX(p.x), left0 + 4) : right0;
            self.cx = (left + right) / 2;
            self.width = Math.round(right - left);
          } else if (drag.edge === 't') {
            self.top = Math.round(Math.min(clampY(p.y), o.bottom - 8));
          } else {
            self.bottom = Math.round(Math.max(clampY(p.y), o.top + 8));
          }
          // 크기를 같게: 폭뿐 아니라 위·아래 끝도 끌고 있는 레인에 맞춘다
          // (예전에는 끈 쪽 끝만 맞춰서, 위아래로 옮긴 레인이 있으면 높이가 서로 달라졌다)
          if (ui.syncLaneSize) syncLaneBoxes(g.lanes, self);
        }, `lane-edge-${drag.edge}`);
        break;
      }
      case 'new-lane':
        setDrag({ ...drag, cx: clampX(p.x), cy: clampY(p.y) });
        break;
      case 'new-band':
        setDrag({ ...drag, cy: clampY(p.y) });
        break;
      case 'band-tilt': {
        update((d) => {
          const b = findGel(d, gel.id)?.lanes.find((x) => x.id === drag.laneId)?.bands.find((x) => x.id === drag.bandId);
          if (!b) return;
          // 모서리를 1px 움직이면 기울기는 2px 바뀐다 (모서리는 중심에서 폭의 절반만큼 떨어져 있음)
          b.tilt = Math.round((drag.orig + drag.side * 2 * (p.y - drag.iy)) * 10) / 10;
        }, `band-tilt-${drag.bandId}`);
        break;
      }
      case 'move-band': {
        const dy = Math.round(p.y - drag.iy);
        if (!drag.moved && Math.abs(dy) * view.scale < 3) return;
        if (!drag.moved) setDrag({ ...drag, moved: true });
        update((d) => {
          const l = findGel(d, gel.id)?.lanes.find((x) => x.id === drag.laneId);
          const b = l?.bands.find((x) => x.id === drag.bandId);
          if (!l || !b) return;
          const len = Math.round(l.bottom) - Math.round(l.top) - 1;
          const span = drag.orig.end - drag.orig.start;
          const start = Math.max(0, Math.min(len - span, drag.orig.start + dy));
          b.start = start;
          b.end = start + span;
        }, `band-move-${drag.bandId}`);
        break;
      }
      case 'band-edge': {
        update((d) => {
          const l = findGel(d, gel.id)?.lanes.find((x) => x.id === drag.laneId);
          const b = l?.bands.find((x) => x.id === drag.bandId);
          if (!l || !b) return;
          const pos = Math.round(p.y - Math.round(l.top));
          const len = Math.round(l.bottom) - Math.round(l.top) - 1;
          if (drag.edge === 's') b.start = Math.max(0, Math.min(b.end - 1, pos));
          else b.end = Math.min(len, Math.max(b.start + 1, pos));
        }, `band-edge-${drag.bandId}-${drag.edge}`);
        break;
      }
    }
  };

  const onPointerUp = () => {
    if (!drag || !data) { setDrag(null); return; }
    if (drag.kind === 'new-lane') {
      const w = Math.abs(drag.cx - drag.ix), h = Math.abs(drag.cy - drag.iy);
      const ref = gel.lanes.find((l) => l.id === ui.selectedLaneId) ?? gel.lanes[gel.lanes.length - 1];
      let lane: Lane;
      if (w * view.scale < 6 && h * view.scale < 6) {
        // 클릭: 기존 레인과 같은 크기로 추가
        const width = ref?.width ?? Math.max(10, Math.round(data.width / 12));
        const top = ref?.top ?? Math.round(data.height * 0.05);
        const bottom = ref?.bottom ?? Math.round(data.height * 0.95);
        lane = newLane({ cx: drag.ix, width, top, bottom });
      } else {
        const top = Math.min(drag.iy, drag.cy), bottom = Math.max(drag.iy, drag.cy);
        lane = newLane({ cx: (drag.ix + drag.cx) / 2, width: Math.max(4, Math.round(w)), top, bottom });
      }
      update((d) => {
        const g = findGel(d, gel.id)!;
        const nextIdx = g.lanes.filter((l) => l.cx < lane.cx).length;
        lane.sample = `S${g.lanes.length + 1}`;
        g.lanes.splice(nextIdx, 0, lane);
        if (ui.syncLaneSize) syncLaneBoxes(g.lanes, lane);
      });
      selectLane(lane.id);
    } else if (drag.kind === 'new-band') {
      const lane = gel.lanes.find((l) => l.id === drag.laneId);
      if (lane) {
        const a = Math.round(Math.min(drag.iy, drag.cy) - Math.round(lane.top));
        const b = Math.round(Math.max(drag.iy, drag.cy) - Math.round(lane.top));
        if (b - a >= 2) {
          const band = newBand(Math.max(0, a), b);
          update((d) => {
            const l = findGel(d, gel.id)?.lanes.find((x) => x.id === lane.id);
            if (!l) return;
            band.end = Math.min(Math.round(l.bottom - l.top) - 1, b);
            l.bands.push(band);
            l.bands.sort((p, q) => p.start - q.start);
          });
          selectLane(lane.id, band.id);
        }
      }
    }
    setDrag(null);
  };

  const sw = (px: number) => px / view.scale;
  // 화면에 맞춘 배율보다 크게 확대했는지 (화면 이동 안내를 띄울 때 씀)
  const fitScale = data && size.width ? Math.min((size.width - 56) / data.width, (size.height - 56) / data.height) : 1;
  const zoomed = !!data && view.scale > fitScale * 1.15;
  const selectedLane = gel.lanes.find((l) => l.id === ui.selectedLaneId);
  const hoverRaw = hover && data ? data.raw[Math.floor(hover.y) * data.width + Math.floor(hover.x)] : null;
  const hoverSig = hover && data ? data.signal[Math.floor(hover.y) * data.width + Math.floor(hover.x)] : null;
  const cursor = drag?.kind === 'pan' ? 'grabbing' : space ? 'grab' : ui.tool === 'lane' || ui.tool === 'band' ? 'crosshair' : 'default';

  return (
    <div
      ref={wrapRef}
      className="viewport"
      style={{ cursor }}
      onWheel={onWheel}
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerLeave={() => setHover(null)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {data && (
        <>
          <canvas ref={canvasRef} className="image" style={{ transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})`, imageRendering: view.scale >= 1 ? 'pixelated' : 'auto' }} />
          <svg
            className="overlay"
            width={data.width}
            height={data.height}
            style={{ transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.scale})` }}
          >
            {gel.lanes.map((lane, i) => {
              const sel = lane.id === ui.selectedLaneId;
              const x = lane.cx - lane.width / 2;
              const xr = x + lane.width;
              const { x0, x1 } = laneColumns(lane, data.width, gel.profile.edgeTrimPct);
              const color = lane.excluded ? LANE_EXCLUDED : sel ? LANE_SELECTED : LANE_NORMAL;
              return (
                <g key={lane.id} opacity={lane.excluded ? 0.55 : 1}>
                  {/* 레인 틀을 먼저 그려야 그 위의 밴드를 클릭할 수 있다 */}
                  <rect data-kind="lane" data-lane={lane.id} x={x} y={lane.top} width={lane.width} height={lane.bottom - lane.top}
                    fill={sel ? 'rgba(10,124,255,0.07)' : 'transparent'} stroke={color} strokeWidth={sw(sel ? 2.4 : 1.8)}
                    style={{ cursor: ui.tool === 'band' ? 'crosshair' : 'move' }} pointerEvents="all" fillOpacity={1} />
                  {lane.bands.map((b, bi) => {
                    const t = targets.find((q) => q.id === b.targetId);
                    const c = t?.color ?? BAND_DEFAULT_COLOR;
                    const bsel = sel && b.id === ui.selectedBandId;
                    const y0 = Math.round(lane.top) + b.start, y1 = Math.round(lane.top) + b.end + 1;
                    // 기울기: 왼쪽 끝은 -tilt/2, 오른쪽 끝은 +tilt/2 만큼 내려간다
                    const dy = (b.tilt ?? 0) / 2;
                    const poly = (yy: number) => `${x},${yy - dy} ${xr},${yy + dy}`;
                    return (
                      <g key={b.id}>
                        {/* 레인 도구에서는 밴드가 레인 이동을 막지 않도록 클릭을 통과시킨다 */}
                        <polygon data-kind="band" data-lane={lane.id} data-band={b.id}
                          points={`${poly(y0)} ${xr},${y1 + dy} ${x},${y1 - dy}`}
                          pointerEvents={ui.tool === 'lane' ? 'none' : 'all'} style={{ cursor: 'move' }}
                          fill={c} fillOpacity={bsel ? 0.3 : 0.14} stroke={c} strokeOpacity={0.95} strokeWidth={sw(bsel ? 2.2 : 1.4)} />
                        {(sel || ui.tool === 'band') && ui.tool !== 'lane' && (
                          <>
                            <line data-kind="band-edge" data-edge="s" data-lane={lane.id} data-band={b.id} x1={x} x2={xr} y1={y0 - dy} y2={y0 + dy} stroke="transparent" strokeWidth={sw(9)} style={{ cursor: 'ns-resize' }} />
                            <line data-kind="band-edge" data-edge="e" data-lane={lane.id} data-band={b.id} x1={x} x2={xr} y1={y1 - dy} y2={y1 + dy} stroke="transparent" strokeWidth={sw(9)} style={{ cursor: 'ns-resize' }} />
                          </>
                        )}
                        {view.scale * (y1 - y0) > 12 && (
                          <text x={xr + sw(4)} y={(y0 + y1) / 2 + dy} fontSize={sw(11)} fill={c} dominantBaseline="middle"
                            style={{ pointerEvents: 'none', paintOrder: 'stroke' }} stroke="rgba(255,255,255,0.85)" strokeWidth={sw(2.5)}>{bi + 1}</text>
                        )}
                      </g>
                    );
                  })}
                  {sel && gel.profile.edgeTrimPct > 0 && (
                    <rect x={x0} y={lane.top} width={x1 - x0} height={lane.bottom - lane.top} fill="none" stroke={color} strokeDasharray={`${sw(4)} ${sw(3)}`} strokeWidth={sw(1.2)} pointerEvents="none" />
                  )}
                  {/* 레인 가장자리: 마우스를 올리면 바로 크기 조절 (선택·레인 도구) */}
                  {ui.tool !== 'band' && (
                    <>
                      <line data-kind="edge-l" data-lane={lane.id} x1={x} x2={x} y1={lane.top} y2={lane.bottom} stroke="transparent" strokeWidth={sw(8)} style={{ cursor: 'ew-resize' }} />
                      <line data-kind="edge-r" data-lane={lane.id} x1={xr} x2={xr} y1={lane.top} y2={lane.bottom} stroke="transparent" strokeWidth={sw(8)} style={{ cursor: 'ew-resize' }} />
                      <line data-kind="edge-t" data-lane={lane.id} x1={x} x2={xr} y1={lane.top} y2={lane.top} stroke="transparent" strokeWidth={sw(8)} style={{ cursor: 'ns-resize' }} />
                      <line data-kind="edge-b" data-lane={lane.id} x1={x} x2={xr} y1={lane.bottom} y2={lane.bottom} stroke="transparent" strokeWidth={sw(8)} style={{ cursor: 'ns-resize' }} />
                    </>
                  )}
                  {sel && ui.tool !== 'band' && [[x, lane.top], [xr, lane.top], [x, lane.bottom], [xr, lane.bottom]].map(([hx, hy], k) => (
                    <rect key={k} x={hx - sw(3.5)} y={hy - sw(3.5)} width={sw(7)} height={sw(7)} fill={LANE_SELECTED} stroke="#fff" strokeWidth={sw(1)} pointerEvents="none" />
                  ))}
                  <text x={lane.cx} y={lane.top - sw(7)} fontSize={sw(13)} textAnchor="middle" fill={color} fontWeight={700}
                    style={{ pointerEvents: 'none', paintOrder: 'stroke' }} stroke="rgba(255,255,255,0.9)" strokeWidth={sw(3.5)}>
                    {lane.sample || tr('레인 {n}', { n: i + 1 })}
                  </text>
                </g>
              );
            })}
            {/* 밴드 기울기 손잡이는 모든 레인보다 나중에(맨 위에) 그린다.
                레인 안에서 그리면 오른쪽 손잡이가 옆 레인의 테두리·가장자리 핸들에 가려 잡히지 않는다 */}
            {(() => {
              const lane = gel.lanes.find((l) => l.id === ui.selectedLaneId);
              const b = lane?.bands.find((q) => q.id === ui.selectedBandId);
              if (!lane || !b) return null;
              const c = targets.find((q) => q.id === b.targetId)?.color ?? BAND_DEFAULT_COLOR;
              const x = lane.cx - lane.width / 2, xr = x + lane.width;
              const dy = (b.tilt ?? 0) / 2;
              const y0 = Math.round(lane.top) + b.start;
              return ([[x, y0 - dy, -1], [xr, y0 + dy, 1]] as [number, number, number][]).map(([hx, hy, side]) => (
                <circle key={side} data-kind="band-tilt" data-lane={lane.id} data-band={b.id} data-side={side}
                  cx={hx} cy={hy} r={sw(6)} fill={c} stroke="#fff" strokeWidth={sw(1.5)} style={{ cursor: 'ns-resize' }}>
                  <title>{tr('위아래로 끌어 밴드 기울기를 맞춥니다')}</title>
                </circle>
              ));
            })()}
            {drag?.kind === 'new-lane' && (
              <rect x={Math.min(drag.ix, drag.cx)} y={Math.min(drag.iy, drag.cy)} width={Math.abs(drag.cx - drag.ix)} height={Math.abs(drag.cy - drag.iy)}
                fill="rgba(10,124,255,0.14)" stroke={DRAFT} strokeWidth={sw(2)} strokeDasharray={`${sw(5)} ${sw(3)}`} />
            )}
            {drag?.kind === 'new-band' && (() => {
              const l = gel.lanes.find((q) => q.id === drag.laneId);
              return l ? <rect x={l.cx - l.width / 2} y={Math.min(drag.iy, drag.cy)} width={l.width} height={Math.abs(drag.cy - drag.iy)}
                fill={BAND_DEFAULT_COLOR} fillOpacity={0.22} stroke={BAND_DEFAULT_COLOR} strokeWidth={sw(2)} /> : null;
            })()}
          </svg>
        </>
      )}

      {(status.state === 'loading' || status.state === 'processing') && (
        <>
          <div className="progress" style={{ width: `${status.state === 'processing' ? Math.max(5, status.progress * 100) : 5}%` }} />
          {!data && <div className="center-msg">{tr('이미지 처리 중…')}</div>}
        </>
      )}
      {status.state === 'error' && <div className="center-msg"><div className="note err">{status.message}</div></div>}

      <div className="hud">
        <div className="hud-chip">{Math.round(view.scale * 100)}%</div>
        {zoomed && <div className="hud-chip pan">{tr('화면 이동: 오른쪽 버튼 끌기')}</div>}
        {hover && hoverRaw != null && (
          <div className="hud-chip">
            x {Math.floor(hover.x)}, y {Math.floor(hover.y)} · {tr('원본')} {fmt(hoverRaw, 5)} · {tr('신호')} {fmt(hoverSig, 4)}
          </div>
        )}
        {selectedLane && <div className="hud-chip">{tr('선택: {name} · 폭 {w}px', { name: selectedLane.sample || tr('레인@one'), w: Math.round(selectedLane.width) })}</div>}
      </div>
      {zoomed && !panLearned && !drag && (
        <div className="pan-hint" role="status">
          <MouseIcon />
          <div>
            <b>{tr('확대한 화면을 옮기려면')}</b>
            <span><Rich text={tr('마우스 **오른쪽 버튼**을 누른 채 끄세요')} /></span>
            <small>{ui.tool === 'band' ? tr('왼쪽 버튼으로 끌면 밴드가 그려집니다 · 휠: 확대/축소') : tr('왼쪽 버튼으로 끌면 레인이 그려집니다 · 휠: 확대/축소')}</small>
          </div>
          <button className="btn sm" onClick={() => { sessionStorage.setItem(PAN_LEARNED_KEY, '1'); setPanLearned(true); }}>{tr('알겠어요')}</button>
        </div>
      )}
      <div className="view-controls">
        <button className="btn sm icon" onClick={() => zoomBy(1 / 1.25)} title={tr('축소')}><Icon name="zoomout" size={14} /></button>
        <button className="btn sm icon" onClick={() => zoomBy(1.25)} title={tr('확대')}><Icon name="zoomin" size={14} /></button>
        <button className="btn sm icon" onClick={() => { userMoved.current = false; fit(); }} title={tr('화면에 맞춤 (F)')}><Icon name="fit" size={14} /></button>
        <button className="btn sm icon" onClick={() => { userMoved.current = true; setView((v) => ({ ...v, scale: 1, tx: size.width / 2 - (data?.width ?? 0) / 2, ty: size.height / 2 - (data?.height ?? 0) / 2 })); }} title={tr('100% 원본 크기')}>1:1</button>
      </div>
    </div>
  );
}

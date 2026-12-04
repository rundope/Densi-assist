import { useEffect, useLayoutEffect, useRef, useState, type ReactNode } from 'react';
import { tr } from '../i18n';

const PATHS: Record<string, string> = {
  plus: 'M12 5v14M5 12h14',
  clipboard: 'M9 3h6v4H9zM9 5H6a1 1 0 0 0-1 1v14a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-3M9 13h6M9 17h4',
  undo: 'M9 14 4 9l5-5M4 9h10a6 6 0 0 1 0 12h-3',
  redo: 'm15 14 5-5-5-5M20 9H10a6 6 0 0 0 0 12h3',
  chev: 'm9 18 6-6-6-6',
  down: 'm6 9 6 6 6-6',
  left: 'm15 18-6-6 6-6',
  right: 'm9 18 6-6-6-6',
  x: 'M18 6 6 18M6 6l12 12',
  trash: 'M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6',
  cursor: 'm4 4 7.07 17 2.51-7.39L21 11.07z',
  lane: 'M5 3h5v18H5zM14 3h5v18h-5z',
  band: 'M3 10h18M3 14h18',
  point: 'M3 17 9 11l4 4 8-8',
  fit: 'M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5',
  zoomin: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3M11 8v6M8 11h6',
  zoomout: 'M11 4a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM21 21l-4.3-4.3M8 11h6',
  grid: 'M3 3h8v8H3zM13 3h8v8h-8zM3 13h8v8H3zM13 13h8v8h-8z',
  single: 'M3 4h18v16H3z',
  wand: 'M15 4V2M15 16v-2M8 9h2M20 9h2M17.8 11.8 19 13M15 9h0M17.8 6.2 19 5M3 21l9-9M12.2 6.2 11 5',
  upload: 'M12 16V4M7 9l5-5 5 5M4 20h16',
  download: 'M12 4v12M7 11l5 5 5-5M4 20h16',
  folder: 'M3 7a2 2 0 0 1 2-2h4l2 2h8a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z',
  help: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM9.1 9a3 3 0 0 1 5.8 1c0 2-3 3-3 3M12 17h0',
  table: 'M3 5h18v14H3zM3 10h18M3 15h18M9 5v14',
  chart: 'M4 20V10M10 20V4M16 20v-8M22 20H2',
  curve: 'M3 20c4 0 6-16 18-16M3 20h18M3 4v16',
  star: 'm12 3 2.8 5.7 6.2.9-4.5 4.4 1 6.2L12 17.3 6.5 20.2l1-6.2L3 9.6l6.2-.9z',
  copy: 'M9 9h11v11H9zM5 15H4V4h11v1',
  filter: 'M3 5h18l-7 8v6l-4 2v-8z',
  globe: 'M12 22a10 10 0 1 0 0-20 10 10 0 0 0 0 20zM2 12h20M12 2a15 15 0 0 1 0 20M12 2a15 15 0 0 0 0 20',
  eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12zM12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6z',
  rotate: 'M21 12a9 9 0 1 1-3-6.7L21 8M21 3v5h-5',
  flip: 'M12 3v18M8 7 3 12l5 5M16 7l5 5-5 5',
  more: 'M5 12h0M12 12h0M19 12h0',
  check: 'M20 6 9 17l-5-5',
  alert: 'M12 9v4M12 17h0M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z',
  sparkle: 'M12 3v4M12 17v4M3 12h4M17 12h4M6 6l2.5 2.5M15.5 15.5 18 18M6 18l2.5-2.5M15.5 8.5 18 6',
};

export function Icon({ name, size = 16, stroke = 1.8, fill }: { name: keyof typeof PATHS | string; size?: number; stroke?: number; fill?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill={fill ?? 'none'} stroke="currentColor" strokeWidth={stroke} strokeLinecap="round" strokeLinejoin="round" aria-hidden>
      <path d={PATHS[name] ?? ''} />
    </svg>
  );
}

export function NumberSlider(props: {
  label: ReactNode;
  value: number;
  min: number;
  max: number;
  step: number;
  unit?: string;
  hint?: ReactNode;
  /** 라벨 옆 ? 아이콘을 누르면 나오는 설명 */
  help?: ReactNode;
  /** 라벨 줄 오른쪽에 놓는 요소 (예: '측정에도 적용' 체크) */
  extra?: ReactNode;
  onChange: (v: number) => void;
  log?: boolean;
}) {
  const { label, value, min, max, step, unit, hint, help, extra, onChange } = props;
  // 짧은 단위(px, %, 도)는 숫자 칸 바로 뒤에 붙여 어떤 값의 단위인지 한눈에 보이게 한다
  const shortUnit = !!unit && unit.length <= 3;
  const [text, setText] = useState(String(value));
  useEffect(() => setText(String(roundTo(value, step))), [value, step]);
  return (
    <div className="field">
      <div className="label"><span>{label}{help && <Help>{help}</Help>}</span>{extra ?? (unit && !shortUnit && <span className="hint">{unit}</span>)}</div>
      <div className={`slider-row ${shortUnit ? 'with-unit' : ''}`}>
        <input type="range" min={min} max={max} step={step} value={Math.min(max, Math.max(min, value))} onChange={(e) => onChange(Number(e.target.value))} />
        <input
          type="number" step={step} value={text}
          onChange={(e) => {
            setText(e.target.value);
            const v = Number(e.target.value);
            if (e.target.value !== '' && Number.isFinite(v)) onChange(v);
          }}
          onBlur={() => setText(String(roundTo(value, step)))}
        />
        {shortUnit && <span className="unit">{unit}</span>}
      </div>
      {hint && <div className="hint">{hint}</div>}
    </div>
  );
}

function roundTo(v: number, step: number) {
  const d = Math.max(0, -Math.floor(Math.log10(step)));
  return Number(v.toFixed(Math.min(d, 6)));
}

export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: { value: T; label: ReactNode; title?: string }[]; onChange: (v: T) => void }) {
  return (
    <div className="seg" role="radiogroup">
      {options.map((o) => (
        <button key={String(o.value)} className={o.value === value ? 'on' : ''} title={o.title} onClick={() => onChange(o.value)} role="radio" aria-checked={o.value === value}>
          {o.label}
        </button>
      ))}
    </div>
  );
}

export function Menu({ button, children, align = 'right' }: { button: (open: boolean, toggle: () => void) => ReactNode; children: (close: () => void) => ReactNode; align?: 'left' | 'right' }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ top: number; left?: number; right?: number } | null>(null);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    const close = () => setOpen(false);
    // 메뉴 안의 목록을 스크롤할 때는 닫지 않는다 (필터 값 목록 등)
    const onScroll = (e: Event) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    window.addEventListener('mousedown', onDown);
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', close);
    // 가로로 스크롤되는 이미지 띠 안에서도 잘리지 않도록 메뉴는 화면 기준(fixed)으로 띄우고, 스크롤하면 닫는다
    document.addEventListener('scroll', onScroll, true);
    return () => {
      window.removeEventListener('mousedown', onDown); window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', close); document.removeEventListener('scroll', onScroll, true);
    };
  }, [open]);
  const toggle = () => {
    if (!open && ref.current) {
      const r = ref.current.getBoundingClientRect();
      setPos(align === 'left' ? { top: r.bottom + 4, left: Math.max(8, r.left) } : { top: r.bottom + 4, right: Math.max(8, window.innerWidth - r.right) });
    }
    setOpen((o) => !o);
  };
  return (
    <div className="menu-wrap" ref={ref}>
      {button(open, toggle)}
      {open && pos && <div className={`menu ${align === 'left' ? 'left' : ''}`} style={{ position: 'fixed', top: pos.top, left: pos.left, right: pos.right }}>{children(() => setOpen(false))}</div>}
    </div>
  );
}

export function Modal({ title, onClose, children, width }: { title: ReactNode; onClose: () => void; children: ReactNode; width?: number }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);
  return (
    <div className="modal-back" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal" style={width ? { width: `min(${width}px, 100%)` } : undefined} role="dialog" aria-modal>
        <div className="modal-head"><h3>{title}</h3><button className="btn ghost icon" onClick={onClose} aria-label={tr('닫기')}><Icon name="x" /></button></div>
        <div className="modal-body">{children}</div>
      </div>
    </div>
  );
}

export function useElementSize<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ro = new ResizeObserver(([entry]) => {
      const r = entry.contentRect;
      setSize((s) => (s.width === Math.round(r.width) && s.height === Math.round(r.height) ? s : { width: Math.round(r.width), height: Math.round(r.height) }));
    });
    ro.observe(el);
    return () => ro.disconnect();
  }, []);
  return [ref, size] as const;
}

/**
 * 클립보드에 글자 복사. navigator.clipboard는 HTTPS에서만 있으므로,
 * 사내 HTTP 서버에서도 되도록 예전 방식(execCommand)으로 대체한다.
 */
export async function copyText(text: string): Promise<boolean> {
  try {
    if (navigator.clipboard && window.isSecureContext) {
      await navigator.clipboard.writeText(text);
      return true;
    }
  } catch { /* 아래 방식으로 재시도 */ }
  const ta = document.createElement('textarea');
  ta.value = text;
  ta.setAttribute('readonly', '');
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  let ok = false;
  try { ok = document.execCommand('copy'); } catch { ok = false; }
  ta.remove();
  return ok;
}

/** 파일 선택 대화상자 열기 */
export function pickFiles(accept: string, multiple: boolean): Promise<File[]> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.multiple = multiple;
    input.onchange = () => resolve(Array.from(input.files ?? []));
    input.click();
  });
}

/**
 * 라벨 옆의 동그란 ? 아이콘. 누르면 설명이 떠서, 설명 글을 화면에 계속 펼쳐 두지 않아도 된다.
 * 설정 패널이 스크롤되어도 잘리지 않도록 화면 기준(fixed)으로 위치를 잡는다.
 */
export function Help({ children }: { children: ReactNode }) {
  const [pos, setPos] = useState<{ x: number; y: number } | null>(null);
  const btn = useRef<HTMLButtonElement>(null);
  const pop = useRef<HTMLDivElement>(null);
  /**
   * 설명 창 위치: 기본은 버튼 아래. 아래 공간이 모자라면(화면 아래쪽의 ?) 버튼 위로 올리고,
   * 위아래 모두 모자라면 화면 안에 들어오게 붙인다(창 높이는 CSS에서 화면 높이로 제한, 넘치면 창 안에서 스크롤).
   */
  const place = () => {
    const r = btn.current!.getBoundingClientRect();
    const x = Math.max(8, Math.min(r.left - 8, window.innerWidth - 276));
    const h = pop.current?.offsetHeight ?? 0;
    const vh = window.innerHeight;
    let y = r.bottom + 6;
    if (h && y + h > vh - 8) y = r.top - 6 - h >= 8 ? r.top - 6 - h : Math.max(8, vh - 8 - h);
    return { x, y };
  };
  const open = pos != null;
  // 같은 클릭으로 화면 배치가 바뀔 수 있으므로(위쪽 안내 말풍선 등), 그려진 뒤 버튼 위치를 다시 재서 붙인다
  useLayoutEffect(() => {
    if (!open) return;
    const p = place();
    setPos((q) => (q && q.x === p.x && q.y === p.y ? q : p));
  }, [open]);
  useEffect(() => {
    if (!pos) return;
    const close = (e: Event) => {
      if (e instanceof MouseEvent && btn.current?.contains(e.target as Node)) return;
      // 설명 창 안을 누르거나 창 안에서 스크롤할 때는 닫지 않는다
      if ((e.target as HTMLElement | null)?.closest?.('.help-pop')) return;
      setPos(null);
    };
    const key = (e: KeyboardEvent) => { if (e.key === 'Escape') setPos(null); };
    window.addEventListener('mousedown', close);
    window.addEventListener('keydown', key);
    window.addEventListener('resize', close);
    document.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('mousedown', close);
      window.removeEventListener('keydown', key);
      window.removeEventListener('resize', close);
      document.removeEventListener('scroll', close, true);
    };
  }, [pos]);
  return (
    <>
      <button ref={btn} type="button" className={`help-btn ${pos ? 'on' : ''}`} aria-label={tr('설명 보기')} title={tr('설명 보기')}
        onClick={(e) => {
          e.stopPropagation();
          if (pos) { setPos(null); return; }
          setPos(place());
        }}>?</button>
      {pos && <div ref={pop} className="help-pop" role="note" style={{ left: pos.x, top: pos.y }}>{children}</div>}
    </>
  );
}

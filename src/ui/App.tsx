import { useEffect, useState } from 'react';
import { createDemoProject, addImageFiles, nameClipboardFiles, pasteFromClipboard } from '../state/actions';
import { deleteStoredProject, exportProjectFile, importProjectFile, listProjects, loadStoredProject, saveProject, type ProjectIndexEntry } from '../state/persist';
import { newProject } from '../state/project';
import { findGel, useApp } from '../state/store';
import { AnalyzeView, IMAGE_ACCEPT } from './analyze/AnalyzeView';
import { ResultsView } from './results/ResultsView';
import { Icon, Menu, Modal, pickFiles } from './common';
import { getLang, LANGS, setLang, tr } from '../i18n';
import { Rich } from './Rich';

export function App() {
  const tab = useApp((s) => s.ui.tab);
  const hasGels = useApp((s) => s.project.gels.length > 0);
  const [dragOver, setDragOver] = useState(false);
  useShortcuts();

  useEffect(() => {
    let depth = 0;
    const hasFiles = (e: DragEvent) => Array.from(e.dataTransfer?.types ?? []).includes('Files');
    const enter = (e: DragEvent) => { if (hasFiles(e)) { depth++; setDragOver(true); } };
    const leave = (e: DragEvent) => { if (hasFiles(e)) { depth = Math.max(0, depth - 1); if (!depth) setDragOver(false); } };
    const over = (e: DragEvent) => { if (hasFiles(e)) e.preventDefault(); };
    const drop = (e: DragEvent) => {
      if (!hasFiles(e)) return;
      e.preventDefault();
      depth = 0;
      setDragOver(false);
      const files = Array.from(e.dataTransfer?.files ?? []);
      const proj = files.find((f) => f.name.endsWith('.densi'));
      if (proj) openProjectFile(proj);
      else addImageFiles(files);
    };
    // 클립보드에 복사한 이미지(캡처·다른 프로그램에서 복사)나 탐색기에서 복사한 이미지 파일을 Ctrl+V로 추가
    const paste = (e: ClipboardEvent) => {
      const cd = e.clipboardData;
      if (!cd) return;
      let files = Array.from(cd.files).filter((f) => f.type.startsWith('image/') || /\.(tiff?|png|jpe?g|bmp)$/i.test(f.name));
      if (!files.length) {
        files = Array.from(cd.items)
          .filter((it) => it.kind === 'file' && it.type.startsWith('image/'))
          .map((it) => it.getAsFile())
          .filter((f): f is File => f !== null);
      }
      if (!files.length) return; // 글자 붙여넣기는 건드리지 않음
      e.preventDefault();
      const named = nameClipboardFiles(files);
      addImageFiles(named);
    };
    window.addEventListener('paste', paste);
    window.addEventListener('dragenter', enter);
    window.addEventListener('dragleave', leave);
    window.addEventListener('dragover', over);
    window.addEventListener('drop', drop);
    return () => {
      window.removeEventListener('paste', paste);
      window.removeEventListener('dragenter', enter);
      window.removeEventListener('dragleave', leave);
      window.removeEventListener('dragover', over);
      window.removeEventListener('drop', drop);
    };
  }, []);

  return (
    <div className="app">
      <Header />
      <main className="main">
        {/* 표준곡선 화면은 당분간 숨긴다 (코드는 ui/calibration에 보관) */}
        {!hasGels && tab !== 'results' ? <EmptyState /> : tab === 'results' ? <ResultsView /> : <AnalyzeView />}
      </main>
      {dragOver && <div className="drop-overlay">{tr('놓으면 이미지를 프로젝트에 추가합니다')}</div>}
      <Toasts />
    </div>
  );
}

async function openProjectFile(file: File) {
  const app = useApp.getState();
  try {
    const p = await importProjectFile(file);
    app.loadProject(p);
    app.toast({ kind: 'success', text: tr('"{name}" 프로젝트를 열었습니다.', { name: p.name }) });
  } catch (e) {
    app.toast({ kind: 'error', text: tr('프로젝트 파일을 열 수 없습니다: {msg}', { msg: e instanceof Error ? e.message : String(e) }) }, 8000);
  }
}

function Header() {
  const project = useApp((s) => s.project);
  const ui = useApp((s) => s.ui);
  const past = useApp((s) => s.past.length);
  const future = useApp((s) => s.future.length);
  const saveState = useApp((s) => s.saveState);
  const { update, undo, redo, setUi, loadProject, toast } = useApp.getState();
  const [openList, setOpenList] = useState(false);
  const [help, setHelp] = useState(false);
  const bands = project.gels.reduce((s, g) => s + g.lanes.reduce((a, l) => a + l.bands.length, 0), 0);

  return (
    <header className="header">
      <div className="brand">
        <span className="brand-mark"><svg width="14" height="14" viewBox="0 0 14 14"><rect x="1" y="3" width="3" height="2" rx=".6" fill="#fff" /><rect x="5.5" y="3" width="3" height="2" rx=".6" fill="#fff" opacity=".7" /><rect x="10" y="3" width="3" height="2" rx=".6" fill="#fff" opacity=".4" /><rect x="1" y="9" width="12" height="1.4" rx=".6" fill="#fff" opacity=".9" /></svg></span>
        Densi-assist
      </div>
      <input className="project-name" value={project.name} onChange={(e) => update((d) => { d.name = e.target.value; }, 'project-name')} aria-label={tr('프로젝트 이름')} />
      <nav className="tabs">
        <button className={`tab ${ui.tab === 'analyze' ? 'active' : ''}`} onClick={() => setUi({ tab: 'analyze' })}><Icon name="lane" size={14} />{tr('분석')}<span className="count">{project.gels.length}</span></button>
        <button className={`tab ${ui.tab === 'results' ? 'active' : ''}`} onClick={() => setUi({ tab: 'results' })}><Icon name="table" size={14} />{tr('결과')}<span className="count">{bands}</span></button>
      </nav>
      <div className="spacer" />
      <span className={`save-state ${saveState === 'error' ? 'error' : ''}`}>
        {saveState === 'saved' ? tr('브라우저에 저장됨') : saveState === 'saving' ? tr('저장 중…') : saveState === 'dirty' ? tr('변경됨') : tr('저장 실패')}
      </span>
      <div className="btn-row" style={{ gap: 2 }}>
        <button className="btn ghost icon" disabled={!past} onClick={undo} title={tr('실행 취소 (Ctrl+Z)')}><Icon name="undo" /></button>
        <button className="btn ghost icon" disabled={!future} onClick={redo} title={tr('다시 실행 (Ctrl+Shift+Z)')}><Icon name="redo" /></button>
      </div>
      <Menu button={(_, toggle) => <button className="btn" onClick={toggle}><Icon name="folder" size={15} />{tr('프로젝트')}<Icon name="down" size={13} /></button>}>
        {(close) => (
          <>
            <button onClick={async () => { close(); addImageFiles(await pickFiles(IMAGE_ACCEPT, true)); }}><Icon name="plus" size={15} />{tr('이미지 추가…')}</button>
            <button onClick={() => { close(); pasteFromClipboard(); }}><Icon name="clipboard" size={15} />{tr('복사한 이미지 붙여넣기 (Ctrl+V)')}</button>
            <hr />
            <button onClick={() => { close(); loadProject(newProject()); }}><Icon name="plus" size={15} />{tr('새 프로젝트')}</button>
            <button onClick={() => { close(); setOpenList(true); }}><Icon name="folder" size={15} />{tr('저장된 프로젝트 열기…')}</button>
            <hr />
            <div className="menu-label">{tr('파일 (이미지 포함, 다른 PC로 옮기기)')}</div>
            <button onClick={async () => {
              close();
              const r = await exportProjectFile(useApp.getState().project);
              toast({ kind: r.missing.length ? 'warn' : 'success', text: r.missing.length ? tr('원본 이미지를 찾지 못한 이미지: {list}', { list: r.missing.join(', ') }) : tr('프로젝트 파일(.densi)을 내려받았습니다.') });
            }}><Icon name="download" size={15} />{tr('프로젝트 파일로 저장')}</button>
            <button onClick={async () => { close(); const [f] = await pickFiles('.densi,.zip', false); if (f) openProjectFile(f); }}><Icon name="upload" size={15} />{tr('프로젝트 파일 열기…')}</button>
            <hr />
            <button onClick={() => { close(); createDemoProject(); }}><Icon name="sparkle" size={15} />{tr('데모 프로젝트 만들기')}</button>
          </>
        )}
      </Menu>
      <Menu button={(_, toggle) => (
        <button className="btn ghost lang-btn" onClick={toggle} title="Language / 언어 / 语言"><Icon name="globe" size={15} />{LANGS.find((l) => l.id === getLang())?.label}<Icon name="down" size={13} /></button>
      )}>
        {(close) => (
          <>
            {LANGS.map((l) => (
              <button key={l.id} onClick={() => { close(); if (l.id !== getLang()) setLang(l.id, () => saveProject(useApp.getState().project)); }}>
                <span style={{ width: 15, display: 'inline-flex' }}>{l.id === getLang() && <Icon name="check" size={14} />}</span>{l.label}
              </button>
            ))}
          </>
        )}
      </Menu>
      <button className="btn ghost icon" onClick={() => setHelp(true)} title={tr('도움말·단축키 (?)')}><Icon name="help" /></button>
      {openList && <ProjectList onClose={() => setOpenList(false)} />}
      {help && <HelpModal onClose={() => setHelp(false)} />}
    </header>
  );
}

function ProjectList({ onClose }: { onClose: () => void }) {
  const [list, setList] = useState<ProjectIndexEntry[] | null>(null);
  const current = useApp((s) => s.project.id);
  useEffect(() => { listProjects().then(setList); }, []);
  return (
    <Modal title={tr('저장된 프로젝트')} onClose={onClose}>
      <div className="hint">{tr('이 브라우저에 자동 저장된 프로젝트입니다. 다른 컴퓨터로 옮기려면 "프로젝트 파일로 저장"을 사용하세요.')}</div>
      {!list ? <div>{tr('불러오는 중…')}</div> : !list.length ? <div className="hint">{tr('저장된 프로젝트가 없습니다.')}</div> : (
        <table className="tbl">
          <thead><tr><th>{tr('이름')}</th><th className="num">{tr('이미지')}</th><th>{tr('수정')}</th><th /></tr></thead>
          <tbody>
            {list.map((p) => (
              <tr key={p.id} className={`click ${p.id === current ? 'sel' : ''}`} onClick={async () => {
                const proj = await loadStoredProject(p.id);
                if (proj) { useApp.getState().loadProject(proj); onClose(); }
              }}>
                <td><b>{p.name}</b>{p.id === current && <span className="badge accent" style={{ marginLeft: 6 }}>{tr('열려 있음')}</span>}</td>
                <td className="num">{p.gels}</td>
                <td>{new Date(p.updatedAt).toLocaleString()}</td>
                <td>
                  {p.id !== current && (
                    <button className="btn ghost sm icon" title={tr('삭제')} onClick={async (e) => {
                      e.stopPropagation();
                      if (!confirm(tr('"{name}" 프로젝트를 이 브라우저에서 삭제할까요? 되돌릴 수 없습니다.', { name: p.name }))) return;
                      await deleteStoredProject(p.id);
                      setList(await listProjects());
                    }}><Icon name="trash" size={13} /></button>
                  )}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </Modal>
  );
}

function HelpModal({ onClose }: { onClose: () => void }) {
  const keys: [string, string][] = [
    ['V / L / B', tr('1. 이미지 준비 / 2. 레인 / 3. 밴드 단계로 이동')],
    ['← →', tr('이전 / 다음 레인')],
    ['Delete', tr('선택한 밴드(없으면 레인) 삭제')],
    ['F', tr('이미지를 화면에 맞춤')],
    [tr('오른쪽 버튼 드래그 (또는 Space + 드래그)'), tr('확대한 화면 이동')],
    [tr('마우스 휠'), tr('확대/축소')],
    [tr('Shift + 레인 드래그'), tr('가로로만 이동')],
    ['Ctrl+Z / Ctrl+Shift+Z', tr('실행 취소 / 다시 실행')],
    ['1 / 2', tr('분석 / 결과 탭')],
  ];
  const steps = [
    tr('**이미지 올리기**: 원본 TIFF(16-bit 권장)를 여러 장 한 번에 끌어다 놓거나, 복사한 이미지를 **Ctrl+V**로 붙여넣습니다. (화면 캡처는 8-bit라 정량 정확도가 원본보다 떨어질 수 있음)'),
    tr('**① 이미지 준비**: 밴드 색(어두운/밝은 밴드), 이미지 보정(감마·부드럽게), 배경 제거를 정합니다. 오른쪽 "보정 후" 이미지가 실제로 측정에 쓰이는 모습입니다.'),
    tr('**② 레인**: **레인 검출 (Auto)** 을 누르거나 이미지 위에서 끌어 레인을 그립니다. 레인은 끌어서 옮기고 테두리를 끌어 크기를 바꿉니다. 왼쪽 패널에서 샘플 이름을 적습니다.'),
    tr('**③ 밴드**: **밴드 검출 (Auto)** (옆 ▾에서 민감도 조절)을 누르거나, 레인 안을 위아래로 끌어 밴드를 만듭니다. 양 끝 동그라미로 **기울기**를 맞추고, 왼쪽 **베이스라인**에서 바닥선을 정하는 방법을 고릅니다.'),
    tr('**④ 결과**: 이미지마다 시트가 하나씩 있습니다. 줄을 누르면 왼쪽 이미지에서 그 밴드가 강조되고, 열 제목 ▾로 정렬·필터, 칸을 끌어 **Ctrl+C**로 복사합니다. 엑셀로 저장하면 모든 분석 설정도 함께 기록됩니다.'),
  ];
  return (
    <Modal title={tr('사용 방법')} onClose={onClose} width={680}>
      <p style={{ margin: 0, color: 'var(--text-2)' }}>
        <Rich text={tr('위쪽 파란 순서 표시는 작업 순서대로 **① 이미지 준비 → ② 레인 → ③ 밴드 → ④ 결과**입니다. 단계를 누르거나 오른쪽의 **다음** 버튼을 누르면 이동하고, 왼쪽 패널에는 그 단계에 필요한 항목만 보입니다.')} />
      </p>
      <ol style={{ margin: 0, paddingLeft: 18, display: 'grid', gap: 6 }}>
        {steps.map((s) => <li key={s}><Rich text={s} /></li>)}
      </ol>
      <table className="tbl">
        <tbody>{keys.map(([k, v]) => <tr key={k}><td><kbd>{k}</kbd></td><td>{v}</td></tr>)}</tbody>
      </table>
      <div className="note">{tr('모든 처리는 브라우저 안에서 이루어지며 이미지는 어떤 서버로도 전송되지 않습니다. 작업은 이 브라우저에 자동 저장됩니다.')}</div>
    </Modal>
  );
}

function EmptyState() {
  const [over, setOver] = useState(false);
  return (
    <div className="empty">
      <div className="empty-card">
        <div>
          <h1 style={{ margin: '0 0 6px', fontSize: 24, letterSpacing: '-.02em' }}>{tr('겔·블롯 밴드 정량')}</h1>
          <div style={{ color: 'var(--text-2)' }}>{tr('여러 장의 이미지를 한 프로젝트에서 한 번에 분석합니다. 이미지는 서버로 보내지지 않습니다.')}</div>
        </div>
        <div className={`dropzone ${over ? 'over' : ''}`}
          onClick={async () => addImageFiles(await pickFiles(IMAGE_ACCEPT, true))}
          onDragEnter={() => setOver(true)} onDragLeave={() => setOver(false)} onDrop={() => setOver(false)}>
          <Icon name="upload" size={32} />
          <h2>{tr('이미지를 끌어다 놓거나, 클릭해 선택하거나, Ctrl+V로 붙여넣기')}</h2>
          <div className="hint">{tr('TIFF (8/16/32-bit, 멀티페이지), PNG (16-bit 포함), JPG · 여러 장 동시에 가능')}</div>
          <button className="btn primary" onClick={(e) => { e.stopPropagation(); pasteFromClipboard(); }}>
            <Icon name="clipboard" size={15} />{tr('복사한 이미지 붙여넣기')}
          </button>
          <div className="paste-guide" onClick={(e) => e.stopPropagation()}>
            <b>{tr('붙여넣기 사용법')}</b>
            <ol>
              <li><Rich text={tr('화면 캡처를 하거나 이미지를 복사합니다 (이미지 위에서 우클릭 → 이미지 복사, 또는 Ctrl+C).')} /></li>
              <li><Rich text={tr('이 창의 아무 곳에서나 **Ctrl+V**(맥은 ⌘+V)를 누릅니다. 마우스를 어디에 두어도 됩니다.')} /></li>
              <li><Rich text={tr('키보드를 쓰기 싫으면 위의 **복사한 이미지 붙여넣기** 버튼을 누릅니다. 브라우저가 클립보드 접근을 물으면 "허용"을 누르세요.')} /></li>
            </ol>
          </div>
        </div>
        <div className="btn-row" style={{ justifyContent: 'center' }}>
          <button className="btn" onClick={() => createDemoProject()}><Icon name="sparkle" size={15} />{tr('데모 프로젝트로 둘러보기')}</button>
          <button className="btn ghost" onClick={async () => { const [f] = await pickFiles('.densi,.zip', false); if (f) openProjectFile(f); }}><Icon name="upload" size={15} />{tr('프로젝트 파일 열기')}</button>
        </div>
        <div className="feature-row">
          <div className="feature"><b>{tr('베이스라인 선택')}</b>{tr('Rolling ball 계열, 평활, 수동(밴드별 시작·끝점) 중에서 고르고, 기울어진 밴드도 따라 잽니다.')}</div>
          <div className="feature"><b>{tr('여러 이미지 한 번에')}</b>{tr('여러 장을 한 프로젝트에서 측정하고, 결과는 이미지별 시트로 보고 엑셀로 내보냅니다.')}</div>
          <div className="feature"><b>{tr('재현 가능한 결과')}</b>{tr('모든 설정이 프로젝트에 저장되고 엑셀 내보내기에 함께 기록됩니다.')}</div>
        </div>
      </div>
    </div>
  );
}

function Toasts() {
  const toasts = useApp((s) => s.toasts);
  const dismiss = useApp((s) => s.dismissToast);
  return (
    <div className="toasts" aria-live="polite">
      {toasts.map((t) => (
        <div key={t.id} className={`toast ${t.kind}`}>
          <span className="txt">{t.text}</span>
          {t.action && <button className="btn sm" onClick={() => { t.action!.run(); dismiss(t.id); }}>{t.action.label}</button>}
          <button className="btn ghost sm icon" onClick={() => dismiss(t.id)} aria-label={tr('닫기')}><Icon name="x" size={12} /></button>
        </div>
      ))}
    </div>
  );
}

function useShortcuts() {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      const typing = t instanceof HTMLInputElement || t instanceof HTMLTextAreaElement || t instanceof HTMLSelectElement || t.isContentEditable;
      const s = useApp.getState();
      const mod = e.ctrlKey || e.metaKey;
      if (mod && e.key.toLowerCase() === 'z' && !typing) {
        e.preventDefault();
        if (e.shiftKey) s.redo(); else s.undo();
        return;
      }
      if (mod && e.key.toLowerCase() === 'y' && !typing) { e.preventDefault(); s.redo(); return; }
      if (typing || mod || e.altKey) return;
      const { ui } = s;
      if (e.key === '1') s.setUi({ tab: 'analyze' });
      else if (e.key === '2') s.setUi({ tab: 'results' });
      if (ui.tab !== 'analyze') return;
      const gel = s.project.gels.find((g) => g.id === ui.activeGelId);
      if (e.key === 'v' || e.key === 'Escape') s.setTool('select');
      else if (e.key === 'l') s.setTool('lane');
      else if (e.key === 'b') s.setTool('band');
      else if (e.key === 'f') window.dispatchEvent(new Event('densi:fit'));
      else if ((e.key === 'ArrowRight' || e.key === 'ArrowLeft') && gel?.lanes.length) {
        e.preventDefault();
        const i = gel.lanes.findIndex((l) => l.id === ui.selectedLaneId);
        const n = gel.lanes.length;
        const next = i < 0 ? 0 : (i + (e.key === 'ArrowRight' ? 1 : -1) + n) % n;
        s.setUi({ selectedLaneId: gel.lanes[next].id, selectedBandId: null });
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && gel && ui.selectedLaneId) {
        e.preventDefault();
        if (ui.selectedBandId) {
          s.update((d) => { const l = findGel(d, gel.id)?.lanes.find((x) => x.id === ui.selectedLaneId); if (l) l.bands = l.bands.filter((b) => b.id !== ui.selectedBandId); });
          s.setUi({ selectedBandId: null });
        } else {
          s.update((d) => { const g = findGel(d, gel.id); if (g) g.lanes = g.lanes.filter((l) => l.id !== ui.selectedLaneId); });
          s.setUi({ selectedLaneId: null });
          s.toast({ kind: 'info', text: tr('레인을 삭제했습니다.'), action: { label: tr('되돌리기'), run: () => useApp.getState().undo() } });
        }
      } else if (e.key === '?') {
        // 도움말은 헤더 버튼으로
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);
}

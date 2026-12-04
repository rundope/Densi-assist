import { Fragment, type ReactNode } from 'react';

/**
 * 번역 문구 안의 간단한 표시를 화면 요소로 바꾼다.
 * **굵게**, 줄바꿈(\n)만 지원. 번역문이 문장 구조를 자유롭게 바꿀 수 있게 문단 하나를 통째로 번역한다.
 */
export function Rich({ text }: { text: string }) {
  const out: ReactNode[] = [];
  text.split('\n').forEach((line, li) => {
    if (li) out.push(<br key={`br${li}`} />);
    line.split(/(\*\*[^*]+\*\*)/g).forEach((part, pi) => {
      if (!part) return;
      out.push(part.startsWith('**') && part.endsWith('**')
        ? <b key={`${li}-${pi}`}>{part.slice(2, -2)}</b>
        : <Fragment key={`${li}-${pi}`}>{part}</Fragment>);
    });
  });
  return <>{out}</>;
}

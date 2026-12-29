import type { ReactNode } from 'react';

export function Heading({ step, title, children }: { step: string; title: string; children?: ReactNode }) {
  return <div className="heading"><p className="eyebrow">{step}</p><h1 tabIndex={-1}>{title}</h1>{children && <p className="intro">{children}</p>}</div>;
}

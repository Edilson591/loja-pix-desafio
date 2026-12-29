import type { HTMLAttributes, ReactNode } from 'react';

type CardProps = HTMLAttributes<HTMLElement> & { as?: 'article' | 'aside' | 'section' | 'div'; children: ReactNode };

export function Card({ as: Element = 'section', className = '', ...props }: CardProps) {
  return <Element className={`card ${className}`.trim()} {...props} />;
}

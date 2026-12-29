import type { ButtonHTMLAttributes } from 'react';

type ButtonProps = ButtonHTMLAttributes<HTMLButtonElement> & { variant?: 'primary' | 'secondary' };

export function Button({ variant = 'primary', className = '', ...props }: ButtonProps) {
  return <button className={`${variant === 'secondary' ? 'secondary ' : ''}${className}`.trim()} {...props} />;
}

import { Wallet } from 'lucide-react';

interface BrandMarkProps {
  onClick?: () => void;
  size?: 'sm' | 'md';
  compact?: boolean;
}

export function BrandMark({ onClick, size = 'md', compact = false }: BrandMarkProps) {
  const iconBoxClass = size === 'sm' ? 'w-7 h-7' : 'w-8 h-8';
  const iconClass = size === 'sm' ? 'w-4 h-4' : 'w-5 h-5';
  const textClass = size === 'sm' ? 'text-title-md' : compact ? 'text-title-md' : 'text-title-lg';

  const content = (
    <>
      <span
        className={`inline-flex items-center justify-center ${iconBoxClass} rounded bg-primary text-on-primary shrink-0`}
      >
        <Wallet className={iconClass} aria-hidden="true" strokeWidth={1.9} />
      </span>
      <span className={`font-headline ${textClass} text-on-surface whitespace-nowrap shrink-0`}>
        Clearflow
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        className="inline-flex items-center gap-2.5 text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer"
      >
        {content}
      </button>
    );
  }

  return <div className="inline-flex items-center gap-2.5 text-primary">{content}</div>;
}

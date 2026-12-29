interface BrandMarkProps {
  onClick?: () => void;
  size?: 'sm' | 'md';
  compact?: boolean;
}

export function BrandMark({ onClick, size = 'md', compact = false }: BrandMarkProps) {
  const iconBoxClass =
    size === 'sm' || compact ? 'w-7 h-7 rounded-[6px]' : 'w-8 h-8 rounded-[7px]';
  const textClass = size === 'sm' ? 'text-title-md' : compact ? 'text-title-md' : 'text-title-lg';
  const wordmarkVisibility = compact ? 'hidden min-[420px]:inline' : '';
  const gapClass = compact ? 'gap-2' : 'gap-2.5';

  const content = (
    <>
      <img
        src="/assets/aistudio/clearflow_app_icon_primary_512_d8676ee5.png"
        alt="Clearflow"
        width={32}
        height={32}
        className={`${iconBoxClass} shrink-0 object-contain select-none`}
      />
      <span
        className={`${wordmarkVisibility} font-headline ${textClass} text-on-surface tracking-tight whitespace-nowrap shrink-0`}
      >
        Clearflow
      </span>
    </>
  );

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label="Clearflow home"
        className={`inline-flex items-center ${gapClass} text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary rounded cursor-pointer shrink-0`}
      >
        {content}
      </button>
    );
  }

  return <div className={`inline-flex items-center ${gapClass} text-primary shrink-0`}>{content}</div>;
}

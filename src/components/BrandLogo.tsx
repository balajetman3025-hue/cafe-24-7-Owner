import { cn } from '../lib/utils';

interface BrandLogoProps {
  className?: string;
  size?: 'sm' | 'md' | 'lg';
  showTagline?: boolean;
}

export function BrandLogo({ className, size = 'md', showTagline = false }: BrandLogoProps) {
  const iconSizes = {
    sm: 'h-7 w-7 rounded-lg',
    md: 'h-9 w-9 rounded-xl',
    lg: 'h-11 w-11 rounded-xl',
  };

  const textSizes = {
    sm: 'text-base',
    md: 'text-lg',
    lg: 'text-2xl',
  };

  return (
    <div className={cn('inline-flex items-center gap-2.5 shrink-0', className)}>
      <img
        src="/cafe247-icon.png"
        alt="Cafe 24/7"
        className={cn('object-cover shadow-xs shrink-0', iconSizes[size])}
      />
      <div className="flex flex-col">
        <span
          className={cn(
            'font-display font-bold tracking-tight text-slate-900 whitespace-nowrap leading-none',
            textSizes[size]
          )}
        >
          Cafe <span className="text-[#5B21B6]">24/7</span>
        </span>
        {showTagline && (
          <span className="mt-1 text-xs text-slate-500 whitespace-nowrap">
            Your Neighbourhood, Just a Tap Away.
          </span>
        )}
      </div>
    </div>
  );
}

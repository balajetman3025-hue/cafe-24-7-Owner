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
      <div
        className={cn(
          'flex items-center justify-center bg-gradient-to-br from-[#6D28D9] to-[#3B0764] shadow-xs shrink-0',
          iconSizes[size]
        )}
        aria-hidden="true"
      >
        <svg viewBox="0 0 32 32" className="h-5 w-5 text-white" fill="none">
          <path
            d="M18.25 5.5L8.5 18.25H15.5L13.75 26.5L23.5 13.75H16.5L18.25 5.5Z"
            fill="currentColor"
            stroke="currentColor"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </svg>
      </div>
      <div className="flex flex-col">
        <span
          className={cn(
            'font-display font-bold tracking-tight text-slate-900 whitespace-nowrap leading-none',
            textSizes[size]
          )}
        >
          Zap<span className="text-[#5B21B6]">Local</span>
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

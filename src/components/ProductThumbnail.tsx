import { useEffect, useState } from 'react';
import { Package } from 'lucide-react';
import { resolveAssetUrl } from '../lib/api';
import { cn } from '../lib/utils';

interface ProductThumbnailProps {
  src: string | null;
  alt: string;
  className?: string;
}

export function ProductThumbnail({ src, alt, className }: ProductThumbnailProps) {
  const resolvedSrc = resolveAssetUrl(src);
  const [hasError, setHasError] = useState(false);

  useEffect(() => {
    setHasError(false);
  }, [resolvedSrc]);

  if (!resolvedSrc || hasError) {
    return (
      <div
        className={cn(
          'flex items-center justify-center rounded-lg border border-[#E4E6EF] bg-gradient-to-br from-violet-50 via-slate-50 to-slate-100 text-violet-700 shrink-0',
          className
        )}
        aria-label={alt}
      >
        <Package className="h-5 w-5 opacity-75" aria-hidden="true" />
      </div>
    );
  }

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      referrerPolicy="no-referrer"
      loading="lazy"
      onError={() => setHasError(true)}
      className={cn(
        'rounded-lg border border-[#E4E6EF] object-cover bg-slate-100 shrink-0',
        className
      )}
    />
  );
}

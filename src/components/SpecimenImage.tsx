import { useState } from 'react';
import { Leaf } from 'lucide-react';

interface SpecimenImageProps {
  src: string;
  alt: string;
  caption?: string;
  className?: string;
}

export function SpecimenImage({ src, alt, caption, className = '' }: SpecimenImageProps) {
  const [failed, setFailed] = useState(false);

  if (failed) {
    return (
      <div
        className={`flex flex-col items-center justify-center bg-gradient-to-br from-emerald-50 to-slate-100 border border-slate-200 rounded-xl p-6 text-center ${className}`}
      >
        <Leaf className="h-8 w-8 text-emerald-700 mb-2" />
        <p className="text-sm font-medium text-slate-700">{alt}</p>
        {caption && <p className="text-xs text-slate-500 mt-1">{caption}</p>}
      </div>
    );
  }

  return (
    <figure className={`overflow-hidden rounded-xl border border-slate-200 bg-white ${className}`}>
      <img
        src={src}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="w-full h-full object-cover block"
      />
      {caption && (
        <figcaption className="px-3.5 py-2 text-xs text-slate-600 border-t border-slate-100 bg-slate-50">
          {caption}
        </figcaption>
      )}
    </figure>
  );
}

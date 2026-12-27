import { Apple, Pill, Laptop } from 'lucide-react';

export function CategoryIcon({ category, size = 'md' }) {
  const dims = size === 'sm' ? 'h-8 w-8' : size === 'lg' ? 'h-12 w-12' : 'h-10 w-10';
  const iconDims = size === 'sm' ? 'h-4 w-4' : size === 'lg' ? 'h-6 w-6' : 'h-5 w-5';

  if (category === 'medicine') {
    return (
      <div
        className={`flex ${dims} shrink-0 items-center justify-center rounded-xl bg-violet-50 text-violet-600 border border-violet-100`}
      >
        <Pill className={iconDims} />
      </div>
    );
  }

  if (category === 'electronics') {
    return (
      <div
        className={`flex ${dims} shrink-0 items-center justify-center rounded-xl bg-sky-50 text-sky-600 border border-sky-100`}
      >
        <Laptop className={iconDims} />
      </div>
    );
  }

  return (
    <div
      className={`flex ${dims} shrink-0 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 border border-emerald-100`}
    >
      <Apple className={iconDims} />
    </div>
  );
}

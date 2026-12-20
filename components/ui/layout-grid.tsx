import { Children, type ReactNode } from 'react';

// The first tile spans the thumbnail strip on narrow screens and all rows on wide ones.
export function LayoutGrid({ children }: { children: ReactNode }) {
  const count = Children.count(children);
  const layouts = [
    '',
    'aspect-[16/10]',
    'grid-cols-2 sm:grid-cols-[2fr_1fr]',
    'grid-cols-2 sm:grid-cols-[2fr_1fr] sm:grid-rows-2 sm:[&>:first-child]:row-span-2',
    'grid-cols-3 sm:grid-cols-[2fr_1fr] sm:grid-rows-3 sm:[&>:first-child]:row-span-3',
    'grid-cols-4 sm:grid-cols-[3fr_1fr_1fr] sm:grid-rows-2 sm:[&>:first-child]:row-span-2',
  ];
  return (
    <div className={`grid gap-2 ${layouts[count]} ${count > 1 ? 'max-sm:[&>:first-child]:col-span-full max-sm:[&>:first-child]:aspect-[16/10] max-sm:[&>:not(:first-child)]:aspect-square sm:aspect-[16/9]' : ''}`}>
      {children}
    </div>
  );
}
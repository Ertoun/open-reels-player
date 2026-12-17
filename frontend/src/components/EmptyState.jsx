import { Bookmark } from 'lucide-react';

export default function EmptyState({ children, compact = false }) {
  return (
    <div className={`flex flex-col items-center justify-center text-center ${compact ? 'p-12 opacity-30' : 'h-full p-8 space-y-4 opacity-40'}`}>
      <Bookmark className={`w-12 h-12 ${compact ? 'mb-4' : ''}`} aria-hidden="true" />
      <p className="text-sm">{children}</p>
    </div>
  );
}

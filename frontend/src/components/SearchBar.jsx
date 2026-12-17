import { Search, X } from 'lucide-react';

export default function SearchBar({ value, onChange }) {
  return (
    <div className="relative group">
      <Search
        className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-gray-500 group-focus-within:text-accent-soft transition-colors"
        aria-hidden="true"
      />
      <input
        type="search"
        placeholder="Search by title or theme..."
        aria-label="Search videos by title or theme"
        className="w-full bg-surface-raised border border-gray-800 rounded-xl py-2 pl-9 pr-10 text-xs focus:outline-none focus:border-accent-soft/50 transition-all font-medium [&::-webkit-search-cancel-button]:hidden"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
      {value && (
        <button
          type="button"
          onClick={() => onChange('')}
          className="absolute right-3 top-1/2 -translate-y-1/2 text-gray-500 hover:text-white transition-colors"
          aria-label="Clear search"
        >
          <X className="w-4 h-4" />
        </button>
      )}
    </div>
  );
}

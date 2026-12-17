/** Quick filters built from the most used tags. Clicking the active one clears it. */
export default function TagCloud({ tags, active, onSelect }) {
  if (!tags.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5 px-0.5" aria-label="Popular themes">
      {tags.map((tag) => (
        <button
          key={tag}
          type="button"
          onClick={() => onSelect(active === tag ? '' : tag)}
          aria-pressed={active === tag}
          className={`px-2.5 py-1 rounded-lg text-[10px] font-bold transition-all border ${
            active === tag
              ? 'bg-accent-soft/10 border-accent-soft/50 text-accent-soft'
              : 'bg-white/5 border-white/5 text-gray-500 hover:text-gray-300 hover:bg-white/10'
          }`}
        >
          {tag}
        </button>
      ))}
    </div>
  );
}

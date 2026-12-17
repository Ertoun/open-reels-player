import { Edit3, Heart, Library, Plus, User } from 'lucide-react';

export default function Tabs({ active, editing, onChange }) {
  const tabs = [
    { id: 'library', icon: Library, label: 'Library' },
    { id: 'favorites', icon: Heart, label: 'Favorites' },
    { id: 'personal', icon: User, label: 'Personal' },
    { id: 'add', icon: editing ? Edit3 : Plus, label: editing ? 'Edit' : 'Add' },
  ];
  return (
    <div className="flex border-b border-gray-800 p-1 gap-1 bg-black/20" role="tablist">
      {tabs.map((tab) => (
        <button
          key={tab.id}
          type="button"
          role="tab"
          aria-selected={active === tab.id}
          onClick={() => onChange(tab.id)}
          className={`flex-1 flex flex-col items-center justify-center md:py-2.5 rounded-lg md:rounded-xl transition-all duration-300 ${
            active === tab.id ? 'bg-white/10 text-white shadow-inner' : 'text-gray-500 hover:text-gray-300 hover:bg-white/5'
          }`}
        >
          <tab.icon className={`w-4 h-4 md:w-5 md:h-5 mb-0.5 md:mb-1 ${active === tab.id ? 'text-accent' : ''}`} aria-hidden="true" />
          <span className="text-[8px] md:text-[10px] uppercase font-bold tracking-tight md:tracking-wider">{tab.label}</span>
        </button>
      ))}
    </div>
  );
}

import { Info, Lock, Play } from 'lucide-react';

export default function Header({ hasVideo, showPlayer, onTogglePlayer, showFooter, onToggleFooter, onOpenAdmin }) {
  return (
    <header className="p-3 md:p-6 border-b border-gray-800 flex justify-between items-center bg-black/40 backdrop-blur-md sticky top-0 z-50">
      <div className="flex items-center gap-2 md:gap-3">
        <div className="p-1.5 md:p-2.5 bg-accent rounded-lg md:rounded-xl shadow-lg shadow-accent/10">
          <Play className="w-4 h-4 md:w-5 md:h-5 text-white fill-white" aria-hidden="true" />
        </div>
        <h1 className="text-lg md:text-2xl font-black text-white tracking-tighter">
          OPEN<span className="text-accent">REELS</span>
        </h1>
      </div>
      <div className="flex items-center gap-2">
        <button
          onClick={onOpenAdmin}
          className="p-2 md:p-2.5 rounded-xl text-gray-500 hover:text-white transition-all hover:bg-white/10"
          title="Admin Login"
          aria-label="Admin login"
        >
          <Lock className="w-4.5 h-4.5 md:w-5 md:h-5" />
        </button>
        {hasVideo && (
          <button
            onClick={onTogglePlayer}
            className={`flex items-center gap-1.5 md:gap-2 px-2 md:px-3 py-1.5 md:py-2.5 rounded-lg md:rounded-xl transition-all border ${showPlayer ? 'bg-accent-soft/10 border-accent-soft/20 text-accent-soft' : 'bg-white/10 border-white/10 text-white'}`}
            title={showPlayer ? 'Hide Player' : 'Show Player'}
            aria-pressed={showPlayer}
          >
            <Play className={`w-4 h-4 md:w-5 md:h-5 ${showPlayer ? 'opacity-50' : ''}`} aria-hidden="true" />
            <span className="text-[10px] md:text-xs font-bold uppercase tracking-wider">Toggle</span>
          </button>
        )}
        <button
          onClick={onToggleFooter}
          className={`p-2 md:p-2.5 rounded-xl transition-all ${showFooter ? 'bg-white/10 text-white' : 'text-gray-500 hover:text-white'}`}
          title="Toggle Information"
          aria-label="About and legal information"
          aria-pressed={showFooter}
        >
          <Info className="w-4.5 h-4.5 md:w-5 md:h-5" />
        </button>
      </div>
    </header>
  );
}

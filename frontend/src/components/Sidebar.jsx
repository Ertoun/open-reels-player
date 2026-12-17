import { Loader2, RefreshCw, Send } from 'lucide-react';
import SearchBar from './SearchBar';
import TagCloud from './TagCloud';
import Tabs from './Tabs';
import VideoForm from './VideoForm';
import VideoListItem from './VideoListItem';
import EmptyState from './EmptyState';

const TITLES = { library: 'Library', favorites: 'Favorites', personal: 'Personal' };

function LibraryStatus({ status, slow, onRetry }) {
  if (status === 'loading') {
    return (
      <div className="flex flex-col items-center justify-center p-10 gap-3 text-gray-500" role="status">
        <Loader2 className="w-6 h-6 animate-spin" aria-hidden="true" />
        <p className="text-xs text-center">{slow ? 'Le serveur se réveille, ça peut prendre jusqu’à une minute…' : 'Chargement…'}</p>
      </div>
    );
  }
  return (
    <div className="flex flex-col items-center justify-center p-10 gap-3 text-gray-500" role="alert">
      <p className="text-xs text-center">Impossible de charger la bibliothèque.</p>
      <button type="button" onClick={onRetry} className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/15 text-white text-xs font-bold">
        <RefreshCw className="w-3.5 h-3.5" aria-hidden="true" /> Réessayer
      </button>
    </div>
  );
}

export default function Sidebar({
  query,
  onQueryChange,
  tags,
  activeTab,
  onTabChange,
  editingVideo,
  onSaveVideo,
  onCancelEdit,
  list,
  library,
  currentId,
  isFavorite,
  onSelect,
  onToggleFavorite,
  onEdit,
  onDelete,
  onSubmitToLibrary,
}) {
  const item = (video) => (
    <VideoListItem
      key={video.id}
      video={video}
      active={currentId === video.id}
      favorite={isFavorite(video.id)}
      onSelect={onSelect}
      onToggleFavorite={onToggleFavorite}
      onEdit={onEdit}
      onDelete={onDelete}
    />
  );

  const count = list.isSearch ? list.personal.length + list.library.length : list.data.length;
  const showLibraryStatus = !list.isSearch && activeTab === 'library' && library.status !== 'ready';

  return (
    <div className="w-full md:w-[380px] h-auto flex flex-col bg-surface md:rounded-3xl border-b md:border border-gray-800 overflow-hidden md:max-h-[85vh] shadow-2xl">
      <div className="p-3 border-b border-gray-800 bg-black/10 space-y-3">
        <SearchBar value={query} onChange={onQueryChange} />
        <TagCloud tags={tags} active={query} onSelect={onQueryChange} />
      </div>

      <Tabs active={activeTab} editing={Boolean(editingVideo)} onChange={onTabChange} />

      <div className="flex-1 max-h-[60vh] md:max-h-[71vh] overflow-y-auto p-4 space-y-3 custom-scrollbar" role="tabpanel">
        {activeTab === 'add' ? (
          <VideoForm key={editingVideo?.id || 'new'} initial={editingVideo} onSubmit={onSaveVideo} onCancel={onCancelEdit} />
        ) : (
          <div className="space-y-4">
            <div className="flex justify-between items-center bg-white/5 p-3 rounded-xl border border-white/5">
              <div>
                <h3 className="text-xs font-black uppercase tracking-widest text-gray-400">{list.isSearch ? 'Search Results' : TITLES[activeTab]}</h3>
                <p className="text-[10px] text-gray-500 font-medium" aria-live="polite">{count} items</p>
              </div>
              {!list.isSearch && list.data.length > 0 && activeTab === 'personal' && (
                <button
                  type="button"
                  onClick={onSubmitToLibrary}
                  className="flex items-center gap-1.5 px-2.5 py-1.5 bg-accent-soft/10 hover:bg-accent-soft/20 rounded-lg text-[10px] font-black text-accent-soft transition-all border border-accent-soft/20 shadow-sm"
                  title="Submit all personal videos to public library"
                >
                  <Send className="w-3 h-3" aria-hidden="true" />
                  Soumettre à la bibliothèque
                </button>
              )}
            </div>

            {list.isSearch ? (
              <>
                {list.personal.length > 0 && (
                  <div className="space-y-3">
                    <div className="text-[10px] font-black text-blue-500/50 uppercase tracking-widest px-2 pt-2">Personal Results</div>
                    {list.personal.map(item)}
                  </div>
                )}
                {list.library.length > 0 && (
                  <div className="space-y-3">
                    <div className="text-[10px] font-black text-gray-500 uppercase tracking-widest px-2 pt-2">Library Results</div>
                    {list.library.map(item)}
                  </div>
                )}
                {count === 0 && <EmptyState compact>Pas de résultats.</EmptyState>}
              </>
            ) : showLibraryStatus ? (
              <LibraryStatus status={library.status} slow={library.slow} onRetry={library.retry} />
            ) : list.data.length === 0 ? (
              <EmptyState>Aucune vidéo ici.</EmptyState>
            ) : (
              list.data.map(item)
            )}
          </div>
        )}
      </div>
    </div>
  );
}

import { Edit3, Heart, Trash2 } from 'lucide-react';
import { isYouTube, parseTags } from '../lib/video';
import { thumbnailUrl } from '../lib/api';

/**
 * One row of the list. The row is a <div>: the main <button> plays the
 * video and the action buttons are its siblings (buttons can't be nested).
 */
export default function VideoListItem({ video, active, favorite, onSelect, onToggleFavorite, onEdit, onDelete }) {
  const thumb = thumbnailUrl(video);
  return (
    <div
      className={`w-full rounded-xl transition-all duration-300 group relative border ${
        active ? 'bg-white/5 border-white/10 ring-1 ring-white/5' : 'bg-transparent border-transparent hover:bg-white/[0.03]'
      }`}
    >
      <button
        type="button"
        onClick={() => onSelect(video)}
        className="w-full text-left p-2 flex gap-3 rounded-xl"
        aria-current={active ? 'true' : undefined}
      >
        {thumb && (
          <img
            src={thumb}
            alt=""
            loading="lazy"
            className="w-9 aspect-[9/16] object-cover rounded-md bg-white/5 shrink-0"
          />
        )}
        <div className="flex flex-col flex-1 pr-14 min-w-0">
          <h4
            className={`font-bold text-[13px] line-clamp-1 transition-colors leading-tight mb-1.5 ${
              active ? 'text-white' : 'text-gray-400 group-hover:text-gray-200'
            }`}
          >
            {video.title}
          </h4>
          <div className="flex flex-wrap gap-1.5">
            <span className="text-[9px] font-black bg-white/5 px-1.5 py-0.5 rounded-md border border-white/10 text-gray-500 uppercase tracking-tighter">
              {isYouTube(video.url) ? 'YOUTUBE' : 'CLIP'}
            </span>
            {video.isCustom && (
              <span className="text-[9px] font-black bg-accent-soft/10 px-1.5 py-0.5 rounded-md border border-accent-soft/20 text-accent uppercase tracking-tighter">
                CUSTOM
              </span>
            )}
            {parseTags(video.tags)
              .slice(0, 5)
              .map((tag) => (
                <span
                  key={tag}
                  className="text-[9px] font-semibold bg-white/10 px-1.5 py-0.5 rounded-md border border-white/5 text-gray-400 truncate max-w-[70px]"
                >
                  {tag}
                </span>
              ))}
          </div>
        </div>
      </button>

      <div className="absolute top-2 right-3 flex flex-row gap-1.5 opacity-100 md:opacity-0 group-hover:opacity-100 group-focus-within:opacity-100 transition-opacity z-10">
        <button
          type="button"
          onClick={() => onToggleFavorite(video.id)}
          className={`p-1.5 rounded-full transition-all shadow-sm ${
            favorite
              ? 'text-accent-soft bg-white/10 border border-white/10'
              : 'text-gray-500 hover:text-white bg-black/40 backdrop-blur-md border border-white/5'
          }`}
          aria-label={favorite ? `Remove “${video.title}” from favorites` : `Add “${video.title}” to favorites`}
          aria-pressed={favorite}
        >
          <Heart className="w-3.5 h-3.5" fill={favorite ? 'currentColor' : 'none'} />
        </button>
        {video.isCustom && (
          <>
            <button
              type="button"
              onClick={() => onEdit(video)}
              className="p-1.5 rounded-full text-gray-500 hover:text-blue-400 bg-black/40 backdrop-blur-md border border-white/5 transition-all shadow-sm"
              aria-label={`Edit “${video.title}”`}
            >
              <Edit3 className="w-3.5 h-3.5" />
            </button>
            <button
              type="button"
              onClick={() => onDelete(video.id)}
              className="p-1.5 rounded-full text-gray-500 hover:text-red-400 bg-black/40 backdrop-blur-md border border-white/5 transition-all shadow-sm"
              aria-label={`Delete “${video.title}”`}
            >
              <Trash2 className="w-3.5 h-3.5" />
            </button>
          </>
        )}
      </div>
    </div>
  );
}

import { useState } from 'react';
import { X } from 'lucide-react';

const EMPTY = { title: '', url: '', tags: '' };
const inputClass =
  'w-full bg-surface-raised border border-gray-800 rounded-xl p-3 text-sm focus:outline-none focus:border-accent-soft/50 focus:ring-1 focus:ring-accent-soft/50 transition-all';

/** Add / edit form for personal videos. Remount with a new `key` to reset. */
export default function VideoForm({ initial, onSubmit, onCancel }) {
  const [fields, setFields] = useState(initial ? { ...EMPTY, ...initial, tags: initial.tags || '' } : EMPTY);
  const [error, setError] = useState('');
  const editing = Boolean(initial);
  const set = (key) => (e) => setFields((f) => ({ ...f, [key]: e.target.value }));

  const submit = (e) => {
    e.preventDefault();
    setError('');
    const title = fields.title.trim();
    const url = fields.url.trim();
    if (!title || !url) return setError("Le titre et l'URL sont requis.");
    try {
      if (!['http:', 'https:'].includes(new URL(url).protocol)) throw new Error();
    } catch {
      return setError("L'URL doit être un lien valide (http/https).");
    }
    onSubmit({ title, url, tags: fields.tags.trim() });
  };

  return (
    <div className="space-y-6 py-2">
      <div className="flex justify-between items-start">
        <div>
          <h3 className="text-lg font-bold mb-1">{editing ? 'Edit Video' : 'Add New Video'}</h3>
          <p className="text-xs text-gray-500">
            {editing ? 'Update your video details below.' : 'Paste a YouTube or Instagram link to add it to your collection.'}
          </p>
        </div>
        {editing && (
          <button type="button" onClick={onCancel} className="p-1.5 hover:bg-white/10 rounded-lg transition-colors text-gray-400" aria-label="Cancel editing">
            <X className="w-5 h-5" />
          </button>
        )}
      </div>

      <form onSubmit={submit} className="space-y-4" noValidate>
        <div className="space-y-2">
          <label htmlFor="vf-title" className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">Title</label>
          <input id="vf-title" type="text" placeholder="My favorite reel..." className={inputClass} value={fields.title} onChange={set('title')} maxLength={200} />
        </div>
        <div className="space-y-2">
          <label htmlFor="vf-url" className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">Video URL (YT, IG, etc.)</label>
          <input
            id="vf-url"
            type="url"
            inputMode="url"
            placeholder="https://www.youtube.com/watch?v=... ou Instagram"
            className={inputClass}
            value={fields.url}
            onChange={set('url')}
            aria-describedby="vf-url-help"
          />
          <p id="vf-url-help" className="text-[10px] text-gray-600 px-1">Supports: YouTube, Instagram, Twitter/X and Facebook via yt-dlp.</p>
        </div>
        <div className="space-y-2">
          <label htmlFor="vf-tags" className="text-xs font-bold text-gray-400 uppercase tracking-widest pl-1">Themes / Chips (e.g. funny, sports)</label>
          <input id="vf-tags" type="text" placeholder="funny, nature, volleyball..." className={inputClass} value={fields.tags} onChange={set('tags')} />
        </div>

        {error && <p className="text-xs text-accent-soft pl-1" role="alert">{error}</p>}

        <div className="flex gap-3 pt-2">
          {editing && (
            <button type="button" onClick={onCancel} className="flex-1 bg-gray-800 hover:bg-gray-700 p-3 rounded-xl font-bold text-sm transition-all">
              Cancel
            </button>
          )}
          <button type="submit" className="flex-[2] bg-white text-black hover:bg-gray-200 p-3 rounded-xl font-bold text-sm shadow-lg active:scale-95 transition-transform">
            {editing ? 'Save Changes' : 'Add to Collection'}
          </button>
        </div>
      </form>
    </div>
  );
}

import { useEffect, useRef, useState } from 'react';
import { ExternalLink, Heart, Info, Loader2, Play } from 'lucide-react';
import { playbackUrl } from '../lib/api';
import { playbackErrorMessage } from '../lib/video';

/** Asks the API why a stream failed, to show a precise message. */
async function diagnose(src, signal) {
  try {
    const res = await fetch(src, { headers: { Range: 'bytes=0-0' }, signal });
    if (res.ok) return 'UNKNOWN';
    const body = await res.json().catch(() => null);
    return body?.error || 'UNKNOWN';
  } catch (err) {
    return err.name === 'AbortError' ? null : 'NETWORK';
  }
}

/**
 * Loading overlay, error overlay and the <video> element for one source.
 * It is keyed by `src`, so a new video or a retry starts with fresh state.
 */
function Stage({ src, visible, videoRef, onRetry }) {
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const diagnoseRef = useRef(null);

  useEffect(() => () => diagnoseRef.current?.abort(), []);

  const onError = async () => {
    setLoading(false);
    setError(playbackErrorMessage());
    diagnoseRef.current?.abort();
    diagnoseRef.current = new AbortController();
    const code = await diagnose(src, diagnoseRef.current.signal);
    if (code) setError(playbackErrorMessage(code));
  };

  return (
    <>
      {loading && (
        <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/80 z-20 backdrop-blur-xl" role="status">
          <div className="relative">
            <div className="absolute -inset-4 bg-white/10 blur-xl opacity-20 animate-pulse rounded-full" />
            <Loader2 className="w-14 h-14 text-white animate-spin relative" aria-hidden="true" />
          </div>
          <div className="mt-8 text-center space-y-2">
            <p className="text-lg font-bold tracking-tight">CHARGEMENT...</p>
            <p className="text-xs text-gray-500 italic px-8 max-w-[280px]">Veuillez patienter... Récupération du flux vidéo</p>
          </div>
        </div>
      )}

      {error && (
        <div className="absolute inset-0 flex items-center justify-center bg-black/90 z-30 p-8" role="alert">
          <div className="bg-accent-soft/10 border border-accent-soft/30 p-8 rounded-[2rem] text-center max-w-xs backdrop-blur-md">
            <div className="w-12 h-12 bg-accent-soft/20 text-accent-soft rounded-full flex items-center justify-center mx-auto mb-4">
              <Info className="w-6 h-6" aria-hidden="true" />
            </div>
            <p className="text-red-400 font-medium mb-6 leading-relaxed">{error}</p>
            <button
              onClick={onRetry}
              className="w-full bg-accent-soft hover:bg-accent text-white px-6 py-3 rounded-xl text-sm font-bold transition-all shadow-lg shadow-accent-soft/20"
            >
              Retry Connection
            </button>
          </div>
        </div>
      )}

      {visible && (
        <video
          ref={videoRef}
          src={src}
          controls
          autoPlay
          playsInline
          className="w-full h-full object-contain transition-all duration-700 cursor-pointer"
          onCanPlay={() => setLoading(false)}
          onError={onError}
        />
      )}
    </>
  );
}

export default function Player({ video, playToggle, visible, onShow, isFavorite, onToggleFavorite, videoRef }) {
  const [retry, setRetry] = useState({ id: null, n: 0 });
  // Retries only count for the video they were made on.
  const attempt = retry.id === video?.id ? retry.n : 0;
  const base = video ? playbackUrl(video) : '';
  const src = base && attempt ? `${base}${base.includes('?') ? '&' : '?'}retry=${attempt}` : base;

  // Clicking the selected video again toggles play/pause.
  useEffect(() => {
    const el = videoRef.current;
    if (!playToggle || !el) return;
    if (el.paused) el.play().catch(() => {});
    else el.pause();
  }, [playToggle, videoRef]);

  return (
    <div
      className={`flex-1 flex flex-col items-center justify-center bg-surface-sunken md:rounded-[2.5rem] relative max-h-full md:max-h-[85vh] w-[min(92vw,450px)] md:w-full mx-auto my-8 md:my-0 md:border border-gray-800/50 overflow-hidden shadow-[0_0_50px_rgba(0,0,0,0.5)] rounded-[2rem] transition-all duration-500 ${!visible ? 'opacity-0 scale-95 pointer-events-none' : 'opacity-100 scale-100'}`}
    >
      {!video ? (
        <div className="text-gray-500 text-center space-y-6 p-12">
          <div className="relative mx-auto w-24 h-24 flex items-center justify-center">
            <div className="absolute inset-0 bg-white/5 rounded-full animate-pulse" />
            <Play className="w-12 h-12 text-white opacity-10" aria-hidden="true" />
          </div>
          <div>
            <p className="text-xl font-bold text-gray-300">Prêt à regarder ?</p>
            <p className="text-sm text-gray-600 mt-2">Sélectionne une vidéo</p>
          </div>
        </div>
      ) : (
        <>
          <Stage
            key={src}
            src={src}
            visible={visible}
            videoRef={videoRef}
            onRetry={() => setRetry({ id: video.id, n: attempt + 1 })}
          />
          <div className="absolute top-6 left-6 right-6 flex justify-between items-center pointer-events-none">
            <div className="bg-black/40 backdrop-blur-xl px-4 py-2 rounded-2xl border border-white/10 pointer-events-auto">
              <p className="text-xs font-bold truncate max-w-[200px]">{video.title}</p>
            </div>
            <div className="flex gap-2 pointer-events-auto">
              <button
                onClick={() => onToggleFavorite(video.id)}
                className={`p-3 rounded-full backdrop-blur-xl transition-all border border-white/10 ${
                  isFavorite ? 'bg-accent text-white border-accent-soft shadow-lg shadow-accent/20' : 'bg-black/40 text-white hover:bg-black/60'
                }`}
                aria-label={isFavorite ? 'Remove from favorites' : 'Add to favorites'}
                aria-pressed={isFavorite}
              >
                <Heart className="w-5 h-5" fill={isFavorite ? 'white' : 'none'} />
              </button>
              <a
                href={video.url}
                target="_blank"
                rel="noopener noreferrer"
                className="bg-black/40 hover:bg-black/60 backdrop-blur-xl p-3 rounded-full transition-all border border-white/10 text-white"
                title="View original"
                aria-label="View the original post"
              >
                <ExternalLink className="w-5 h-5" />
              </a>
            </div>
          </div>
        </>
      )}
      {!visible && video && (
        <button
          onClick={onShow}
          className="absolute bottom-8 left-1/2 -translate-x-1/2 bg-white text-black px-6 py-3 rounded-full font-bold shadow-2xl active:scale-95 transition-all flex items-center gap-2"
        >
          <Play className="w-4 h-4" aria-hidden="true" />
          Show Player
        </button>
      )}
    </div>
  );
}

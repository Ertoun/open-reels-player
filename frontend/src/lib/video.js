/** Pure helpers about videos: no React, easy to test. */

export const parseTags = (tags) =>
  String(tags || '')
    .split(',')
    .map((t) => t.trim())
    .filter(Boolean);

export const isYouTube = (url = '') => url.includes('youtube.com') || url.includes('youtu.be');

/** Case-insensitive match on title or tags; "youtube" also matches YouTube links. */
export const matchesQuery = (video, query) => {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  return (
    video.title.toLowerCase().includes(q) ||
    (video.tags || '').toLowerCase().includes(q) ||
    (q === 'youtube' && isYouTube(video.url))
  );
};

/** The `limit` most used tags across the given videos, most used first. */
export const topTags = (videos, limit = 6) => {
  const counts = new Map();
  for (const v of videos) {
    for (const tag of parseTags(v.tags)) {
      const key = tag.toLowerCase();
      counts.set(key, (counts.get(key) || 0) + 1);
    }
  }
  return [...counts.entries()]
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
    .slice(0, limit)
    .map(([tag]) => tag);
};

/** Shape check for personal videos read back from localStorage. */
export const isVideo = (v) => v && typeof v === 'object' && typeof v.id === 'string' && typeof v.title === 'string' && typeof v.url === 'string';

/** Friendly message for a playback failure, from the API error code. */
export const playbackErrorMessage = (code) => {
  switch (code) {
    case 'VIDEO_UNAVAILABLE':
      return 'Cette vidéo est privée, supprimée ou indisponible.';
    case 'PLATFORM_AUTH':
      return 'La plateforme a refusé la requête (cookies expirés ou limite atteinte). Réessaie plus tard.';
    case 'UNSUPPORTED_HOST':
    case 'URL_INVALID':
      return "Ce lien n'est pas pris en charge.";
    case 'TIMEOUT':
      return 'La plateforme met trop de temps à répondre.';
    case 'RATE_LIMITED':
      return 'Trop de requêtes, patiente une minute.';
    case 'NETWORK':
      return 'Impossible de joindre le serveur.';
    default:
      return 'Erreur de lecture. Le lien est peut-être expiré.';
  }
};

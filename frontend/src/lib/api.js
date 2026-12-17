import { API_BASE_URL } from './config';

/** Error thrown for any non-2xx answer; `code` comes from the API body. */
export class ApiError extends Error {
  constructor(status, code, message) {
    super(message);
    this.status = status;
    this.code = code;
  }
}

async function request(path, { method = 'GET', body, token, signal } = {}) {
  let res;
  try {
    res = await fetch(`${API_BASE_URL}${path}`, {
      method,
      signal,
      headers: {
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
  } catch (err) {
    if (err.name === 'AbortError') throw err;
    throw new ApiError(0, 'NETWORK', 'Cannot reach the server.');
  }
  if (res.status === 204) return null;
  const data = await res.json().catch(() => null);
  if (!res.ok) {
    throw new ApiError(res.status, data?.error || 'HTTP_ERROR', data?.message || `Request failed (${res.status})`);
  }
  return data;
}

/** Live proxy of the platform stream (fallback when no stored copy exists). */
export const streamUrl = (videoUrl) => `${API_BASE_URL}/api/stream?url=${encodeURIComponent(videoUrl)}`;

const absolute = (url) => (url && url.startsWith('/') ? `${API_BASE_URL}${url}` : url);

/**
 * What the <video> element plays: the stored, compressed copy when the server
 * has one (fast, no cookies needed), otherwise the live proxy.
 */
export const playbackUrl = (video) =>
  video.media?.status === 'ready' && video.media.url ? absolute(video.media.url) : streamUrl(video.url);

export const thumbnailUrl = (video) => (video.media?.status === 'ready' ? absolute(video.media.thumbnailUrl) : undefined);

export const api = {
  listVideos: (opts) => request('/api/videos', opts),
  submitVideo: ({ title, url, tags }) => request('/api/submissions', { method: 'POST', body: { title, url, tags } }),

  login: (password) => request('/api/auth/login', { method: 'POST', body: { password } }),

  // Admin
  createVideo: (token, video) => request('/api/videos', { method: 'POST', token, body: video }),
  updateVideo: (token, id, video) => request(`/api/videos/${encodeURIComponent(id)}`, { method: 'PUT', token, body: video }),
  deleteVideo: (token, id) => request(`/api/videos/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  listSubmissions: (token) => request('/api/submissions', { token }),
  approveSubmission: (token, id) => request(`/api/submissions/${encodeURIComponent(id)}/approve`, { method: 'POST', token }),
  rejectSubmission: (token, id) => request(`/api/submissions/${encodeURIComponent(id)}`, { method: 'DELETE', token }),
  ingestVideo: (token, id) => request(`/api/media/${encodeURIComponent(id)}/ingest`, { method: 'POST', token }),
  ingestMissing: (token) => request('/api/media/ingest-missing', { method: 'POST', token }),
};

import { useCallback, useEffect, useState } from 'react';

function read(key, fallback, validate) {
  try {
    const raw = window.localStorage.getItem(key);
    if (raw === null) return fallback;
    const value = JSON.parse(raw);
    return validate(value) ? value : fallback;
  } catch {
    // Corrupted or blocked storage must never crash the app.
    return fallback;
  }
}

/**
 * useState persisted in localStorage. Invalid stored data falls back to
 * `fallback`, and changes made in other tabs are picked up.
 */
export function useLocalStorage(key, fallback, validate = () => true) {
  const [value, setValue] = useState(() => read(key, fallback, validate));

  useEffect(() => {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
    } catch {
      /* quota exceeded or private mode: keep the in-memory value */
    }
  }, [key, value]);

  const onStorage = useCallback(
    (e) => {
      if (e.key === key) setValue(read(key, fallback, validate));
    },
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [key],
  );

  useEffect(() => {
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [onStorage]);

  return [value, setValue];
}

import { useEffect, useState } from 'react';
import { useLanguage } from '@/hooks/useLanguage.js';
import { JSONAPI_CACHE_UPDATED_EVENT } from '@/services/api/drupalApi.js';
import {
  fetchPhotoGallery,
  fetchVideoGallery,
  peekPhotoGalleryCache,
  peekVideoGalleryCache,
} from '@/services/api/photoVideoGallery.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';

export function useMediaGallery(type, fallbackItems) {
  const { language } = useLanguage();
  const peekCache = type === 'videos' ? peekVideoGalleryCache : peekPhotoGalleryCache;
  const [data, setData] = useState(() => peekCache(language) ?? null);
  const [loading, setLoading] = useState(() => peekCache(language) == null);

  useEffect(() => {
    let cancelled = false;
    const peek = type === 'videos' ? peekVideoGalleryCache : peekPhotoGalleryCache;

    const load = ({ silent = false } = {}) => {
      const cached = peek(language);
      const fallback = localizedStaticFallback(language, fallbackItems) ?? [];

      if (cached) {
        setData(cached);
        setLoading(false);
      } else if (!silent) {
        setData(null);
        setLoading(true);
      }

      const request =
        type === 'videos'
          ? fetchVideoGallery(language, fallback)
          : fetchPhotoGallery(language, fallback);

      return request
        .then((result) => {
          if (!cancelled) {
            setData(Array.isArray(result) ? result : fallback);
          }
        })
        .catch(() => {
          if (!cancelled && !silent) {
            setData(fallback);
          }
        })
        .finally(() => {
          if (!cancelled) {
            setLoading(false);
          }
        });
    };

    load();

    const handleCacheUpdate = () => {
      if (!cancelled) {
        load({ silent: true });
      }
    };

    window.addEventListener(JSONAPI_CACHE_UPDATED_EVENT, handleCacheUpdate);

    return () => {
      cancelled = true;
      window.removeEventListener(JSONAPI_CACHE_UPDATED_EVENT, handleCacheUpdate);
    };
  }, [language, type, fallbackItems]);

  return {
    items: data ?? localizedStaticFallback(language, fallbackItems) ?? [],
    loading,
  };
}

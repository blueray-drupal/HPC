import { useEffect, useState } from 'react';
import { useLanguage } from '@/hooks/useLanguage.js';
import { JSONAPI_CACHE_UPDATED_EVENT } from '@/services/api/drupalApi.js';
import {
  fetchPublicationsByCategory,
  peekPublicationsCache,
} from '@/services/api/publications.js';

export function useCategoryPublications(categoryId) {
  const { language } = useLanguage();
  const [data, setData] = useState(() => peekPublicationsCache(language, categoryId) ?? null);
  const [loading, setLoading] = useState(() => peekPublicationsCache(language, categoryId) == null);

  useEffect(() => {
    let cancelled = false;

    const load = ({ silent = false } = {}) => {
      const cached = peekPublicationsCache(language, categoryId);

      if (cached) {
        setData(cached);
        setLoading(false);
      } else if (!silent) {
        setLoading(true);
      }

      return fetchPublicationsByCategory(language, categoryId)
        .then((result) => {
          if (!cancelled) {
            setData(Array.isArray(result) ? result : []);
          }
        })
        .catch(() => {
          if (!cancelled && !silent) {
            setData([]);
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
  }, [language, categoryId]);

  const publications = Array.isArray(data) ? data : [];

  return { publications, loading };
}

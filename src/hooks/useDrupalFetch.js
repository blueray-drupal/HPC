import { useEffect, useState } from 'react';
import { useLanguage } from '@/hooks/useLanguage.js';
import { JSONAPI_CACHE_UPDATED_EVENT } from '@/services/api/drupalApi.js';

export function useDrupalFetch(fetchFn, deps = []) {
  const { language } = useLanguage();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let cancelled = false;

    setData(null);
    setLoading(true);

    const load = ({ silent = false } = {}) => {
      if (!silent) {
        setLoading(true);
      }

      return Promise.resolve(fetchFn(language))
        .then((result) => {
          if (!cancelled) {
            setData(result);
          }
        })
        .catch(() => {
          if (!cancelled && !silent) {
            setData(null);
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
  }, [language, ...deps]);

  return { data, loading };
}

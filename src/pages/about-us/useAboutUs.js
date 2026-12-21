import { useEffect, useState } from 'react';
import { useLanguage } from '@/hooks/useLanguage.js';
import { JSONAPI_CACHE_UPDATED_EVENT } from '@/services/api/drupalApi.js';
import { fetchAboutUsPage, peekAboutUsCache } from '@/services/api/aboutUs.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import { ABOUT_SECTIONS } from './aboutUsData.js';

export function useAboutUs() {
  const { language } = useLanguage();
  const [data, setData] = useState(() => peekAboutUsCache(language) ?? null);
  const [loading, setLoading] = useState(() => peekAboutUsCache(language) == null);

  useEffect(() => {
    let cancelled = false;

    const load = ({ silent = false } = {}) => {
      const cached = peekAboutUsCache(language);

      if (cached) {
        setData(cached);
        setLoading(false);
      } else if (!silent) {
        setData(null);
        setLoading(true);
      }

      const fallback = localizedStaticFallback(language, ABOUT_SECTIONS) ?? {};

      return fetchAboutUsPage(language, fallback)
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
  }, [language]);

  return { data, loading };
}

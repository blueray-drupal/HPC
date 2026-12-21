import { useEffect, useState } from 'react';
import { useLanguage } from '@/hooks/useLanguage.js';
import { JSONAPI_CACHE_UPDATED_EVENT } from '@/services/api/drupalApi.js';
import { fetchNews, fetchNewsCategories, peekNewsCache } from '@/services/api/news.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import { NEWS_ITEMS_FALLBACK } from './newsListData.js';

function staticNewsItems(language) {
  return localizedStaticFallback(language, NEWS_ITEMS_FALLBACK) ?? [];
}

function buildFallbackCategories(language) {
  return [...new Set(staticNewsItems(language).map((item) => item.category).filter(Boolean))].map(
    (name) => ({ id: name, name }),
  );
}

export function useNewsPage() {
  const { language } = useLanguage();
  const [items, setItems] = useState(() => peekNewsCache(language) ?? null);
  const [categories, setCategories] = useState(() => null);
  const [loading, setLoading] = useState(() => peekNewsCache(language) == null);

  useEffect(() => {
    let cancelled = false;

    const load = ({ silent = false } = {}) => {
      const cached = peekNewsCache(language);
      const fallbackItems = staticNewsItems(language);

      if (cached) {
        setItems(cached);
        setLoading(false);
      } else if (!silent) {
        setItems(null);
        setLoading(true);
      }

      const newsPromise = fetchNews(language, {
        onUpdate: (nextItems) => {
          if (!cancelled && Array.isArray(nextItems) && nextItems.length) {
            setItems(nextItems);
            setLoading(false);
          }
        },
      })
        .then((nextItems) => {
          if (!cancelled) {
            setItems(nextItems.length ? nextItems : fallbackItems);
          }
        })
        .catch(() => {
          if (!cancelled && !silent) {
            setItems(fallbackItems);
          }
        });

      const categoriesPromise = fetchNewsCategories(language)
        .then((terms) => {
          if (!cancelled) {
            setCategories(terms.length ? terms : buildFallbackCategories(language));
          }
        })
        .catch(() => {
          if (!cancelled) {
            setCategories(buildFallbackCategories(language));
          }
        });

      return Promise.all([newsPromise, categoriesPromise]).finally(() => {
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

  return {
    items: items ?? staticNewsItems(language),
    categories: categories ?? buildFallbackCategories(language),
    loading,
  };
}

import { useEffect, useMemo, useState } from 'react';
import { useDrupalFetch } from '@/hooks/useDrupalFetch.js';
import { useLanguage } from '@/hooks/useLanguage.js';
import { buildHeroBreadcrumbs, INNER_HERO_BACKGROUND } from '@/i18n/innerHero.js';
import { useTranslation } from '@/i18n/useTranslation.js';
import { fetchMediaBriefings } from '@/services/api/mediaBriefings.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import AboutShareBar from '../../about-us/AboutShareBar/AboutShareBar.jsx';
import InnerHero from '../../about-us/InnerHero/InnerHero.jsx';
import PublicationsPagination from '../../publications/PublicationsPagination/PublicationsPagination.jsx';
import BriefingCard from './BriefingCard.jsx';
import { MEDIA_BRIEFINGS_FALLBACK } from './briefingsData.js';
import './MediaBriefingsList.css';

const BRIEFINGS_PER_PAGE = 9;

export default function MediaBriefingsList() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { data, loading } = useDrupalFetch((lang) =>
    fetchMediaBriefings(lang).catch(() => localizedStaticFallback(lang, MEDIA_BRIEFINGS_FALLBACK) ?? []),
  );
  const briefings = data?.length
    ? data
    : loading
      ? []
      : localizedStaticFallback(language, MEDIA_BRIEFINGS_FALLBACK) ?? [];
  const [currentPage, setCurrentPage] = useState(1);

  const totalPages = Math.max(1, Math.ceil(briefings.length / BRIEFINGS_PER_PAGE));
  const pageItems = useMemo(() => {
    const start = (currentPage - 1) * BRIEFINGS_PER_PAGE;
    return briefings.slice(start, start + BRIEFINGS_PER_PAGE);
  }, [briefings, currentPage]);

  const heroBreadcrumbs = useMemo(
    () =>
      buildHeroBreadcrumbs(language, [
        { key: 'common.home', to: '/' },
        { key: 'pages.mediaBriefings' },
      ]),
    [language],
  );

  useEffect(() => {
    setCurrentPage(1);
  }, [language, data]);

  useEffect(() => {
    if (currentPage > totalPages) {
      setCurrentPage(totalPages);
    }
  }, [currentPage, totalPages]);

  return (
    <div className="media-briefings-list-page">
      <InnerHero
        title={t('pages.mediaBriefings')}
        breadcrumbs={heroBreadcrumbs}
        backgroundImage={INNER_HERO_BACKGROUND}
      />

      <div className="media-briefings-list-page__content">
        <h2 className="media-briefings-list-page__title">{t('pages.mediaBriefings')}</h2>

        {loading ? (
          <div className="media-briefings-list-page__grid" aria-busy="true">
            {Array.from({ length: 6 }, (_, index) => (
              <article key={index} className="media-briefings-list-page__skeleton-card" aria-hidden="true">
                <span className="media-briefings-list-page__skeleton media-briefings-list-page__skeleton--image" />
                <span className="media-briefings-list-page__skeleton media-briefings-list-page__skeleton--date" />
                <span className="media-briefings-list-page__skeleton media-briefings-list-page__skeleton--title" />
                <span className="media-briefings-list-page__skeleton media-briefings-list-page__skeleton--text" />
              </article>
            ))}
            <p className="media-briefings-list-page__loading" role="status">
              {t('common.loading')}
            </p>
          </div>
        ) : briefings.length ? (
          <>
            <div className="media-briefings-list-page__grid">
              {pageItems.map((item) => (
                <BriefingCard key={item.id} item={item} />
              ))}
            </div>

            <PublicationsPagination
              currentPage={currentPage}
              totalPages={totalPages}
              onPageChange={setCurrentPage}
            />
          </>
        ) : (
          <p className="media-briefings-list-page__empty">{t('mediaBriefings.empty')}</p>
        )}
      </div>

      <div className="media-briefings-list-page__share-wrap">
        <AboutShareBar />
      </div>
    </div>
  );
}

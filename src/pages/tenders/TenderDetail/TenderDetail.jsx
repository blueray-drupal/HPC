import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useDrupalFetch } from '@/hooks/useDrupalFetch.js';
import { useLanguage } from '@/hooks/useLanguage.js';
import { buildHeroBreadcrumbs, INNER_HERO_BACKGROUND } from '@/i18n/innerHero.js';
import { useTranslation } from '@/i18n/useTranslation.js';
import { fetchTenderById } from '@/services/api/tenders.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import AboutShareBar from '../../about-us/AboutShareBar/AboutShareBar.jsx';
import InnerHero from '../../about-us/InnerHero/InnerHero.jsx';
import { getTenderById, TENDER_CATEGORIES, TENDER_STATUSES } from '../tendersData.js';
import './TenderDetail.css';

function DownloadIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M9 12.375L4.5 7.875L5.55 6.825L8.25 9.525V2.25H9.75V9.525L12.45 6.825L13.5 7.875L9 12.375ZM3.75 15.75C3.3375 15.75 2.98438 15.6031 2.69063 15.3094C2.39688 15.0156 2.25 14.6625 2.25 14.25V12.75H3.75V14.25H14.25V12.75H15.75V14.25C15.75 14.6625 15.6083 15.0156 15.3146 15.3094C15.0208 15.6031 14.6677 15.75 14.2552 15.75H3.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

function DetailRow({ label, value }) {
  if (!value) return null;

  return (
    <div className="tender-detail__meta-row">
      <span className="tender-detail__meta-label">{label}</span>
      <span className="tender-detail__meta-value">{value}</span>
    </div>
  );
}

export default function TenderDetail() {
  const { id } = useParams();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const fallbackTender = useMemo(
    () => localizedStaticFallback(language, getTenderById(id)),
    [id, language],
  );
  const { data: tender, loading } = useDrupalFetch(
    (lang) => fetchTenderById(lang, id, fallbackTender),
    [id, fallbackTender],
  );

  const resolvedTender = tender ?? fallbackTender;
  const heroBreadcrumbs = useMemo(
    () =>
      resolvedTender
        ? buildHeroBreadcrumbs(language, [
            { key: 'common.home', to: '/' },
            { key: 'nav.tenders', to: '/tenders' },
            { label: resolvedTender.title },
          ])
        : [],
    [language, resolvedTender],
  );

  if (loading) {
    return (
      <div className="tender-detail-page" aria-busy="true">
        <InnerHero
          title={t('nav.tenders')}
          breadcrumbs={buildHeroBreadcrumbs(language, [
            { key: 'common.home', to: '/' },
            { key: 'nav.tenders', to: '/tenders' },
          ])}
          backgroundImage={INNER_HERO_BACKGROUND}
        />
        <div className="tender-detail-page__body">
          <p className="tender-detail-page__loading" role="status">
            {t('tenders.loading')}
          </p>
        </div>
      </div>
    );
  }

  if (!resolvedTender) {
    return <Navigate to="/tenders" replace />;
  }

  const status = TENDER_STATUSES[resolvedTender.status] || TENDER_STATUSES.closed;
  const categoryKey = TENDER_CATEGORIES[resolvedTender.category] ? resolvedTender.category : 'supply';
  const category = TENDER_CATEGORIES[categoryKey];
  const categoryLabel = resolvedTender.categoryLabel || category?.label || '';
  const pdfLabel = resolvedTender.filename
    ? `${t('tenders.downloadPdf')} (${resolvedTender.filename})`
    : t('tenders.downloadPdf');

  return (
    <div className="tender-detail-page">
      <InnerHero
        title={t('nav.tenders')}
        breadcrumbs={heroBreadcrumbs}
        backgroundImage={INNER_HERO_BACKGROUND}
      />

      <div className="tender-detail-page__body">
        <div className="tender-detail-page__inner">
          <article className={`tender-detail__card tender-detail__card--${categoryKey}`}>
            <div className="tender-detail__badges">
              <span className={`tender-detail__badge tender-detail__badge--category tender-detail__badge--${categoryKey}`}>
                {resolvedTender.categoryIcon ? (
                  <img src={resolvedTender.categoryIcon} alt="" className="tender-detail__category-icon" />
                ) : null}
                <span>{categoryLabel}</span>
              </span>
              <span className={`tender-detail__badge tender-detail__badge--${resolvedTender.status}`}>
                {status.label}
              </span>
            </div>

            <header className="tender-detail__header">
              <h1 className="tender-detail__title">{resolvedTender.title}</h1>
            </header>

            <div className="tender-detail__meta">
              <DetailRow label={t('tenders.detail.number')} value={resolvedTender.number} />
              <DetailRow label={t('tenders.detail.category')} value={categoryLabel} />
              <DetailRow label={t('tenders.detail.status')} value={status.label} />
              <DetailRow label={t('tenders.detail.publishDate')} value={resolvedTender.publishDate} />
              <DetailRow
                label={t('tenders.detail.endDate')}
                value={resolvedTender.endDateFormatted || resolvedTender.endDate}
              />
            </div>

            {resolvedTender.bodyHtml ? (
              <div
                className="tender-detail__body tender-detail__body--html"
                dangerouslySetInnerHTML={{ __html: resolvedTender.bodyHtml }}
              />
            ) : resolvedTender.excerpt ? (
              <p className="tender-detail__body">{resolvedTender.excerpt}</p>
            ) : null}

            <div className="tender-detail__actions">
              {resolvedTender.downloadUrl ? (
                <a
                  href={resolvedTender.downloadUrl}
                  className="tender-detail__download"
                  target="_blank"
                  rel="noopener noreferrer"
                  download={resolvedTender.filename || undefined}
                >
                  <DownloadIcon />
                  <span>{pdfLabel}</span>
                </a>
              ) : null}

              <Link to="/tenders" className="tender-detail__back">
                {t('tenders.backToTenders')}
              </Link>
            </div>
          </article>
        </div>
      </div>

      <div className="tender-detail-page__share-wrap">
        <AboutShareBar shareUrl={`/tenders/${resolvedTender.id}`} />
      </div>
    </div>
  );
}
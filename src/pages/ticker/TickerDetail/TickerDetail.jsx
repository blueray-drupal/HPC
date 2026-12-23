import { useMemo } from 'react';
import ContentImage from '@/components/ContentImage/ContentImage.jsx';
import { Link, Navigate, useParams } from 'react-router-dom';
import { useDrupalFetch } from '@/hooks/useDrupalFetch.js';
import { useLanguage } from '@/hooks/useLanguage.js';
import { buildHeroBreadcrumbs, INNER_HERO_BACKGROUND } from '@/i18n/innerHero.js';
import { useTranslation } from '@/i18n/useTranslation.js';
import { fetchTickerById } from '@/services/api/ticker.js';
import AboutShareBar from '../../about-us/AboutShareBar/AboutShareBar.jsx';
import InnerHero from '../../about-us/InnerHero/InnerHero.jsx';
import '../../tenders/TenderDetail/TenderDetail.css';
import './TickerDetail.css';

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

export default function TickerDetail() {
  const { id } = useParams();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { data: ticker, loading } = useDrupalFetch((lang) => fetchTickerById(lang, id), [id]);
  const announcementTitle = t('ticker.announcement');

  const heroBreadcrumbs = useMemo(() => {
    if (ticker) {
      return buildHeroBreadcrumbs(language, [
        { key: 'common.home', to: '/' },
        { key: 'ticker.announcement' },
        { label: ticker.title },
      ]);
    }

    return buildHeroBreadcrumbs(language, [
      { key: 'common.home', to: '/' },
      { key: 'ticker.announcement' },
    ]);
  }, [language, ticker]);

  if (loading) {
    return (
      <div className="tender-detail-page" aria-busy="true">
        <InnerHero
          title={announcementTitle}
          breadcrumbs={heroBreadcrumbs}
          backgroundImage={INNER_HERO_BACKGROUND}
        />
        <div className="tender-detail-page__body">
          <p className="tender-detail-page__loading" role="status">
            {t('ticker.loading')}
          </p>
        </div>
      </div>
    );
  }

  if (!ticker) {
    return <Navigate to="/" replace />;
  }

  const pdfLabel = ticker.filename
    ? `${t('ticker.downloadPdf')} (${ticker.filename})`
    : t('ticker.downloadPdf');

  return (
    <div className="tender-detail-page">
      <InnerHero
        title={announcementTitle}
        breadcrumbs={heroBreadcrumbs}
        backgroundImage={INNER_HERO_BACKGROUND}
      />

      <div className="tender-detail-page__body">
        <div className="tender-detail-page__inner">
          <article className="tender-detail__card">
            <header className="tender-detail__header">
              <h1 className="tender-detail__title">{ticker.title}</h1>
            </header>

            <div className="ticker-detail__image-wrap">
              <ContentImage
                src={ticker.image}
                alt=""
                className="ticker-detail__image"
                placeholderClassName="ticker-detail__image--placeholder"
              />
            </div>

            <div className="tender-detail__meta">
              <DetailRow label={t('ticker.publishDate')} value={ticker.publishDate} />
            </div>

            {ticker.bodyHtml ? (
              <div
                className="tender-detail__body tender-detail__body--html"
                dangerouslySetInnerHTML={{ __html: ticker.bodyHtml }}
              />
            ) : ticker.excerpt ? (
              <p className="tender-detail__body">{ticker.excerpt}</p>
            ) : null}

            <div className="tender-detail__actions">
              {ticker.downloadUrl ? (
                <a
                  href={ticker.downloadUrl}
                  className="tender-detail__download"
                  target="_blank"
                  rel="noopener noreferrer"
                  download={ticker.filename || undefined}
                >
                  <DownloadIcon />
                  <span>{pdfLabel}</span>
                </a>
              ) : null}

              <Link to="/" className="tender-detail__back">
                {t('ticker.backToHome')}
              </Link>
            </div>
          </article>
        </div>
      </div>

      <div className="tender-detail-page__share-wrap">
        <AboutShareBar shareUrl={`/ticker/${ticker.id}`} />
      </div>
    </div>
  );
}
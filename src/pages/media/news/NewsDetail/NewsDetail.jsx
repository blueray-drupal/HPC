import { useMemo } from 'react';
import { Link, Navigate, useParams } from 'react-router-dom';
import ContentImage from '@/components/ContentImage/ContentImage.jsx';
import AboutShareBar from '../../../about-us/AboutShareBar/AboutShareBar.jsx';
import InnerHero from '../../../about-us/InnerHero/InnerHero.jsx';
import { useDrupalFetch } from '@/hooks/useDrupalFetch.js';
import { useLanguage } from '@/hooks/useLanguage.js';
import { fetchNewsById } from '@/services/api/news.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import { buildHeroBreadcrumbs, INNER_HERO_BACKGROUND } from '@/i18n/innerHero.js';
import { translate, useTranslation } from '@/i18n/useTranslation.js';
import { getNewsBody, getNewsById } from '../newsListData.js';
import './NewsDetail.css';

function DownloadIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="16" height="16" viewBox="0 0 18 18" fill="none" aria-hidden="true">
      <path
        d="M9 12.375L4.5 7.875L5.55 6.825L8.25 9.525V2.25H9.75V9.525L12.45 6.825L13.5 7.875L9 12.375ZM3.75 15.75C3.3375 15.75 2.98438 15.6031 2.69063 15.3094C2.39688 15.0156 2.25 14.6625 2.25 14.25V12.75H3.75V14.25H14.25V12.75H15.75V14.25C15.75 14.6625 15.6083 15.0156 15.3146 15.3094C15.0208 15.6031 14.6677 15.75 14.2552 15.75H3.75Z"
        fill="currentColor"
      />
    </svg>
  );
}

function BackArrowIcon() {
  return (
    <svg xmlns="http://www.w3.org/2000/svg" width="11" height="11" viewBox="0 0 11 11" fill="none" aria-hidden="true">
      <path
        d="M2.62969 6.1875L6.47969 10.0375L5.5 11L0 5.5L5.5 0L6.47969 0.9625L2.62969 4.8125H11V6.1875H2.62969Z"
        fill="#F3F9FF"
      />
    </svg>
  );
}

export default function NewsDetail() {
  const { id } = useParams();
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { data: article, loading } = useDrupalFetch(async (lang) => {
    const staticArticle = localizedStaticFallback(lang, getNewsById(id));

    try {
      const item = await fetchNewsById(id, lang);
      return item || staticArticle;
    } catch {
      return staticArticle;
    }
  }, [id]);

  const heroTitle = translate(language, 'nav.media');
  const heroBreadcrumbs = useMemo(
    () =>
      article
        ? buildHeroBreadcrumbs(language, [
            { key: 'common.home', to: '/' },
            { key: 'nav.media', to: '/media/news' },
            { key: 'nav.mediaNews', to: '/media/news' },
            { label: article.title },
          ])
        : [],
    [language, article],
  );

  if (loading) {
    return (
      <div className="news-detail-page" aria-busy="true">
        <InnerHero
          title={heroTitle}
          breadcrumbs={buildHeroBreadcrumbs(language, [
            { key: 'common.home', to: '/' },
            { key: 'nav.media', to: '/media/news' },
            { key: 'nav.mediaNews', to: '/media/news' },
          ])}
          backgroundImage={INNER_HERO_BACKGROUND}
        />
        <div className="news-detail-page__content">
          <article className="news-detail__box">
            <span className="news-detail-page__skeleton news-detail-page__skeleton--meta" />
            <span className="news-detail-page__skeleton news-detail-page__skeleton--title" />
            <span className="news-detail-page__skeleton news-detail-page__skeleton--image" />
            <span className="news-detail-page__skeleton news-detail-page__skeleton--text" />
            <span className="news-detail-page__skeleton news-detail-page__skeleton--text" />
            <span className="news-detail-page__skeleton news-detail-page__skeleton--text news-detail-page__skeleton--text-short" />
            <p className="news-detail-page__loading" role="status">
              {t('common.loading')}
            </p>
          </article>
        </div>
      </div>
    );
  }

  if (!article) {
    return <Navigate to="/media/news" replace />;
  }

  const paragraphs = getNewsBody(article);
  const categoryLabel =
    article.categoryLabel ?? article.category ?? t('news.defaultCategory');
  const pdfLabel = article.pdfFilename
    ? `${t('news.downloadPdf')} (${article.pdfFilename})`
    : t('news.downloadPdf');

  return (
    <div className="news-detail-page">
      <InnerHero
        title={heroTitle}
        breadcrumbs={heroBreadcrumbs}
        backgroundImage={INNER_HERO_BACKGROUND}
      />

      <div className="news-detail-page__content">
        <article className="news-detail__box">
          <header className="news-detail__header">
            <div className="news-detail__meta">
              <span className="news-detail__category">{categoryLabel}</span>
              <time className="news-detail__date" dateTime={article.dateTime}>
                {article.displayDate ?? article.date}
              </time>
            </div>

            <h1 className="news-detail__title">{article.title}</h1>

            <div className="news-detail__actions">
              {article.downloadUrl ? (
                <a
                  href={article.downloadUrl}
                  className="news-detail__download"
                  target="_blank"
                  rel="noopener noreferrer"
                  download={article.pdfFilename || undefined}
                >
                  <DownloadIcon />
                  <span>{pdfLabel}</span>
                </a>
              ) : null}

              <AboutShareBar
                className="news-detail__share"
                shareUrl={article.link}
                ariaLabel={t('share.newsArticle')}
              />
            </div>
          </header>

          <div className="news-detail__image-wrap">
            <ContentImage
              src={article.image}
              alt=""
              className="news-detail__image"
              placeholderClassName="news-detail__image--placeholder"
            />
          </div>

          {article.bodyHtml ? (
            <div
              className="news-detail__body news-detail__body--html"
              dangerouslySetInnerHTML={{ __html: article.bodyHtml }}
            />
          ) : (
            <div className="news-detail__body">
              {paragraphs.map((paragraph) => (
                <p key={paragraph} className="news-detail__paragraph">
                  {paragraph}
                </p>
              ))}
            </div>
          )}
        </article>

        <Link to="/media/news" className="news-detail__back">
          <BackArrowIcon />
          <span>{t('news.backToNews')}</span>
        </Link>
      </div>
    </div>
  );
}

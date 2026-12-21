import { useEffect, useMemo, useState } from 'react';
import { useLanguage } from '@/hooks/useLanguage.js';
import { useTranslation } from '@/i18n/useTranslation.js';
import { getMediaSectionTitle } from '@/i18n/navigation.js';
import PublicationsPagination from '../../../publications/PublicationsPagination/PublicationsPagination.jsx';
import { MediaSectionHeaderIcon } from '../../MediaTabs/MediaTabIcons.jsx';
import NewsFilters from '../NewsFilters/NewsFilters.jsx';
import NewsGrid, { NewsGridSkeleton } from '../NewsGrid/NewsGrid.jsx';
import { useNewsPage } from '../useNewsPage.js';
import {
  filterNews,
  NEWS_CATEGORIES,
  NEWS_PER_PAGE,
  NEWS_YEARS,
  paginateNews,
} from '../newsListData.js';
import './NewsContent.css';

function extractYears(items) {
  return [...new Set(items.map((item) => String(item.year)).filter(Boolean))].sort(
    (a, b) => Number(b) - Number(a),
  );
}

export default function NewsContent() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const sectionTitle = getMediaSectionTitle(language, 'news');
  const { items: newsItems, categories, loading } = useNewsPage();
  const [category, setCategory] = useState('');
  const [year, setYear] = useState('');
  const [query, setQuery] = useState('');
  const [appliedCategory, setAppliedCategory] = useState('');
  const [appliedYear, setAppliedYear] = useState('');
  const [appliedQuery, setAppliedQuery] = useState('');
  const [currentPage, setCurrentPage] = useState(1);

  const years = useMemo(() => {
    const dynamicYears = extractYears(newsItems);
    return dynamicYears.length ? dynamicYears : NEWS_YEARS;
  }, [newsItems]);

  const filteredNews = useMemo(
    () => filterNews(newsItems, { category: appliedCategory, year: appliedYear, query: appliedQuery }),
    [newsItems, appliedCategory, appliedYear, appliedQuery],
  );

  const pagination = useMemo(
    () => paginateNews(filteredNews, currentPage, NEWS_PER_PAGE),
    [filteredNews, currentPage],
  );

  useEffect(() => {
    if (currentPage > pagination.totalPages) {
      setCurrentPage(pagination.totalPages);
    }
  }, [currentPage, pagination.totalPages]);

  const handleSubmit = (event) => {
    event.preventDefault();
    setAppliedCategory(category);
    setAppliedYear(year);
    setAppliedQuery(query);
    setCurrentPage(1);
  };

  const categoryOptions = categories.length ? categories : NEWS_CATEGORIES.map((name) => ({ id: name, name }));

  return (
    <section className="news-content" aria-labelledby="news-section-title">
      <div className="news-content__inner">
        <header className="news-content__header">
          <div className="news-content__header-row">
            <MediaSectionHeaderIcon name="news" />
            <h2 id="news-section-title" className="news-content__title">
              {sectionTitle}
            </h2>
          </div>
          <span className="news-content__header-line" aria-hidden="true" />
        </header>

        <NewsFilters
          categories={categoryOptions}
          years={years}
          category={category}
          year={year}
          query={query}
          onCategoryChange={setCategory}
          onYearChange={setYear}
          onQueryChange={setQuery}
          onSubmit={handleSubmit}
        />

        {loading ? (
          <div className="news-content__loading-wrap" aria-busy="true">
            <NewsGridSkeleton />
            <p className="news-content__loading" role="status">
              {t('common.loading')}
            </p>
          </div>
        ) : (
          <>
            <NewsGrid items={pagination.items} />

            <PublicationsPagination
              currentPage={pagination.currentPage}
              totalPages={pagination.totalPages}
              onPageChange={setCurrentPage}
            />
          </>
        )}
      </div>
    </section>
  );
}

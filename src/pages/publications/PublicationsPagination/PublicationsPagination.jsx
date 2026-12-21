import { ChevronLeft, ChevronRight } from 'lucide-react';
import './PublicationsPagination.css';

function getVisiblePages(currentPage, totalPages) {
  if (totalPages <= 7) {
    return Array.from({ length: totalPages }, (_, index) => index + 1);
  }

  const pages = new Set([1, totalPages, currentPage]);

  for (let page = currentPage - 1; page <= currentPage + 1; page += 1) {
    if (page > 1 && page < totalPages) {
      pages.add(page);
    }
  }

  if (currentPage <= 3) {
    pages.add(2);
    pages.add(3);
    pages.add(4);
  }

  if (currentPage >= totalPages - 2) {
    pages.add(totalPages - 1);
    pages.add(totalPages - 2);
    pages.add(totalPages - 3);
  }

  return [...pages].filter((page) => page >= 1 && page <= totalPages).sort((a, b) => a - b);
}

export default function PublicationsPagination({ currentPage, totalPages, onPageChange }) {
  if (totalPages <= 1) return null;

  const pages = getVisiblePages(currentPage, totalPages);

  return (
    <nav className="publications-pagination" aria-label="ترقيم صفحات الإصدارات">
      <button
        type="button"
        className="publications-pagination__btn publications-pagination__btn--arrow"
        aria-label="الصفحة السابقة"
        disabled={currentPage === 1}
        onClick={() => onPageChange(currentPage - 1)}
      >
        <ChevronRight size={16} aria-hidden="true" />
      </button>

      {pages.map((page, index) => {
        const previousPage = pages[index - 1];
        const showEllipsis = previousPage != null && page - previousPage > 1;

        return (
          <span key={page} className="publications-pagination__item">
            {showEllipsis ? (
              <span className="publications-pagination__ellipsis" aria-hidden="true">
                …
              </span>
            ) : null}
            <button
              type="button"
              className={[
                'publications-pagination__btn',
                page === currentPage ? 'is-active' : '',
              ].join(' ')}
              aria-current={page === currentPage ? 'page' : undefined}
              onClick={() => onPageChange(page)}
            >
              {page}
            </button>
          </span>
        );
      })}

      <button
        type="button"
        className="publications-pagination__btn publications-pagination__btn--arrow"
        aria-label="الصفحة التالية"
        disabled={currentPage === totalPages}
        onClick={() => onPageChange(currentPage + 1)}
      >
        <ChevronLeft size={16} aria-hidden="true" />
      </button>
    </nav>
  );
}

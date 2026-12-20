import { useEffect, useMemo, useState } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { useDrupalFetch } from '@/hooks/useDrupalFetch.js';
import { useLanguage } from '@/hooks/useLanguage.js';
import { getPartnerTabs } from '@/i18n/navigation.js';
import { useTranslation } from '@/i18n/useTranslation.js';
import { fetchPartnersSection } from '@/services/api/partnersSection.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import { PARTNERS_BY_TAB_FALLBACK } from './partnersSectionData.js';
import './PartnersSection.css';

const DESKTOP_CARDS_PER_SLIDE = 4;
const TABLET_CARDS_PER_SLIDE = 2;
const MOBILE_CARDS_PER_SLIDE = 1;

function getCardsPerSlide() {
  if (typeof window === 'undefined') return DESKTOP_CARDS_PER_SLIDE;
  if (window.innerWidth <= 767) return MOBILE_CARDS_PER_SLIDE;
  if (window.innerWidth <= 1023) return TABLET_CARDS_PER_SLIDE;
  return DESKTOP_CARDS_PER_SLIDE;
}

async function fetchPartnersData(language) {
  const tabs = getPartnerTabs(language);

  try {
    return await fetchPartnersSection(language, tabs);
  } catch {
    return {
      tabs,
      partnersByTab: localizedStaticFallback(language, PARTNERS_BY_TAB_FALLBACK) ?? {},
    };
  }
}

export default function PartnersSection() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { data, loading } = useDrupalFetch(fetchPartnersData);
  const tabs = useMemo(
    () => data?.tabs ?? getPartnerTabs(language),
    [data?.tabs, language],
  );
  const partnersByTab =
    data?.partnersByTab ?? localizedStaticFallback(language, PARTNERS_BY_TAB_FALLBACK) ?? {};
  const [activeTab, setActiveTab] = useState('institutions');
  const [slideIndex, setSlideIndex] = useState(0);
  const [cardsPerSlide, setCardsPerSlide] = useState(getCardsPerSlide);

  useEffect(() => {
    if (!tabs.some((tab) => tab.id === activeTab)) {
      setActiveTab(tabs[0]?.id || 'institutions');
    }
  }, [tabs, activeTab]);

  const items = useMemo(
    () => partnersByTab[activeTab] || [],
    [partnersByTab, activeTab],
  );

  const slidesCount = Math.max(1, Math.ceil(items.length / cardsPerSlide));
  const visibleItems = items.slice(
    slideIndex * cardsPerSlide,
    slideIndex * cardsPerSlide + cardsPerSlide,
  );

  useEffect(() => {
    const updateCardsPerSlide = () => {
      setCardsPerSlide(getCardsPerSlide());
    };

    updateCardsPerSlide();
    window.addEventListener('resize', updateCardsPerSlide);
    return () => window.removeEventListener('resize', updateCardsPerSlide);
  }, []);

  useEffect(() => {
    setSlideIndex(0);
  }, [activeTab, cardsPerSlide]);

  useEffect(() => {
    if (slideIndex > slidesCount - 1) {
      setSlideIndex(Math.max(slidesCount - 1, 0));
    }
  }, [slideIndex, slidesCount]);

  const goToPrev = () => {
    setSlideIndex((current) => (current - 1 + slidesCount) % slidesCount);
  };

  const goToNext = () => {
    setSlideIndex((current) => (current + 1) % slidesCount);
  };

  const hasAnyPartners = Object.values(partnersByTab).some((list) => list.length);
  if (loading || !hasAnyPartners) return null;

  return (
    <section className="partners-section" aria-label={t('home.partners.sectionAria')}>
      <div className="partners-section__inner">
        <div className="partners-section__tabs" role="tablist" aria-label={t('home.partners.tabsAria')}>
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={activeTab === tab.id}
              className={[
                'partners-section__tab',
                activeTab === tab.id ? 'is-active' : '',
              ].join(' ')}
              onClick={() => setActiveTab(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>

        <div className="partners-section__carousel">
          <button
            type="button"
            className="partners-section__arrow"
            aria-label={t('home.partners.prevSlide')}
            onClick={goToPrev}
            disabled={slidesCount <= 1}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>

          <div className="partners-section__viewport">
            <div className="partners-section__cards">
              {visibleItems.map((item) =>
                item.link ? (
                  <a
                    key={item.id}
                    href={item.link}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="partners-section__card"
                    aria-label={item.name}
                  >
                    <img src={item.logo} alt={item.name} className="partners-section__logo" />
                  </a>
                ) : (
                  <article key={item.id} className="partners-section__card" aria-label={item.name}>
                    <img src={item.logo} alt={item.name} className="partners-section__logo" />
                  </article>
                ),
              )}
            </div>
          </div>

          <button
            type="button"
            className="partners-section__arrow"
            aria-label={t('home.partners.nextSlide')}
            onClick={goToNext}
            disabled={slidesCount <= 1}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>

        {slidesCount > 1 ? (
          <div className="partners-section__dots" role="tablist" aria-label={t('home.partners.slidesAria')}>
            {Array.from({ length: slidesCount }, (_, index) => (
              <button
                key={`${activeTab}-${index}`}
                type="button"
                role="tab"
                aria-selected={index === slideIndex}
                aria-label={`${t('home.partners.slide')} ${index + 1}`}
                className={['partners-section__dot', index === slideIndex ? 'is-active' : ''].join(' ')}
                onClick={() => setSlideIndex(index)}
              />
            ))}
          </div>
        ) : null}
      </div>
    </section>
  );
}

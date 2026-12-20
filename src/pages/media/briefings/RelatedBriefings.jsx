import { useMemo } from 'react';
import { Link } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { Swiper, SwiperSlide } from 'swiper/react';
import { Navigation, Pagination } from 'swiper/modules';
import { useDrupalFetch } from '@/hooks/useDrupalFetch.js';
import { useLanguage } from '@/hooks/useLanguage.js';
import { useTranslation } from '@/i18n/useTranslation.js';
import { fetchMediaBriefings } from '@/services/api/mediaBriefings.js';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import BriefingCard from './BriefingCard.jsx';
import { MEDIA_BRIEFINGS_FALLBACK } from './briefingsData.js';
import 'swiper/css';
import 'swiper/css/navigation';
import 'swiper/css/pagination';
import './RelatedBriefings.css';

const BRIEFINGS_LIST_PATH = '/media/briefings';

function isSameBriefing(item, current) {
  if (!item || !current) return false;
  return (
    String(item.id) === String(current.id) ||
    (item.nid != null && current.nid != null && String(item.nid) === String(current.nid)) ||
    (current.id != null && item.nid != null && String(item.nid) === String(current.id))
  );
}

export default function RelatedBriefings({ currentBriefing }) {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const { data, loading } = useDrupalFetch((lang) =>
    fetchMediaBriefings(lang).catch(() => localizedStaticFallback(lang, MEDIA_BRIEFINGS_FALLBACK) ?? []),
  );

  const relatedItems = useMemo(() => {
    const items = data?.length
      ? data
      : loading
        ? []
        : localizedStaticFallback(language, MEDIA_BRIEFINGS_FALLBACK) ?? [];

    return items.filter((item) => !isSameBriefing(item, currentBriefing));
  }, [currentBriefing, data, language, loading]);

  if (loading || !relatedItems.length) return null;

  return (
    <section className="related-briefings" aria-labelledby="related-briefings-title">
      <div className="related-briefings__header">
        <h2 id="related-briefings-title" className="related-briefings__title">
          {t('mediaBriefings.relatedTitle')}
        </h2>

        <Link to={BRIEFINGS_LIST_PATH} className="related-briefings__view-all hpc-icon-trailing">
          <ChevronLeft size={18} aria-hidden="true" />
          <span>{t('mediaBriefings.viewAll')}</span>
        </Link>
      </div>

      <Swiper
        className="related-briefings__swiper"
        modules={[Navigation, Pagination]}
        dir={language === 'en' ? 'ltr' : 'rtl'}
        spaceBetween={24}
        slidesPerView={1}
        navigation
        pagination={{ clickable: true }}
        watchOverflow
        onSwiper={(swiper) => {
          swiper.navigation?.nextEl?.setAttribute('aria-label', t('mediaBriefings.next'));
          swiper.navigation?.prevEl?.setAttribute('aria-label', t('mediaBriefings.prev'));
        }}
        breakpoints={{
          768: { slidesPerView: 2 },
          1024: { slidesPerView: 3 },
        }}
      >
        {relatedItems.map((item) => (
          <SwiperSlide key={item.id}>
            <BriefingCard item={item} />
          </SwiperSlide>
        ))}
      </Swiper>
    </section>
  );
}

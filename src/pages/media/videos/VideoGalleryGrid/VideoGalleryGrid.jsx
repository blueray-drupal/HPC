import { useState } from 'react';
import { useTranslation } from '@/i18n/useTranslation.js';
import VideoPopupModal from '../VideoPopupModal/VideoPopupModal.jsx';
import VideoGalleryCard from './VideoGalleryCard.jsx';
import './VideoGalleryGrid.css';

export function VideoGalleryGridSkeleton({ count = 8 }) {
  return (
    <div className="video-gallery-grid" aria-hidden="true">
      {Array.from({ length: count }, (_, index) => (
        <article key={index} className="video-gallery-grid__card video-gallery-grid__card--skeleton">
          <span className="video-gallery-grid__skeleton video-gallery-grid__skeleton--image" />
          <div className="video-gallery-grid__body">
            <span className="video-gallery-grid__skeleton video-gallery-grid__skeleton--title" />
          </div>
        </article>
      ))}
    </div>
  );
}

export default function VideoGalleryGrid({ items }) {
  const { t } = useTranslation();
  const [activeVideo, setActiveVideo] = useState(null);

  if (!items.length) {
    return <p className="video-gallery-grid__empty">{t('media.videos.empty')}</p>;
  }

  return (
    <>
      <div className="video-gallery-grid">
        {items.map((item) => (
          <VideoGalleryCard key={item.id} item={item} onPlay={setActiveVideo} />
        ))}
      </div>

      <VideoPopupModal video={activeVideo} onClose={() => setActiveVideo(null)} />
    </>
  );
}

import { useLanguage } from '@/hooks/useLanguage.js';
import { useTranslation } from '@/i18n/useTranslation.js';
import { getMediaSectionTitle } from '@/i18n/navigation.js';
import { MediaSectionHeaderIcon } from '../../MediaTabs/MediaTabIcons.jsx';
import PhotoGalleryGrid, { PhotoGalleryGridSkeleton } from '../PhotoGalleryGrid/PhotoGalleryGrid.jsx';
import { useMediaGallery } from '../../useMediaGallery.js';
import { PHOTO_GALLERY_ITEMS } from '../photosListData.js';
import './PhotosContent.css';

export default function PhotosContent() {
  const { language } = useLanguage();
  const { t } = useTranslation();
  const sectionTitle = getMediaSectionTitle(language, 'photos');
  const { items, loading } = useMediaGallery('photos', PHOTO_GALLERY_ITEMS);

  return (
    <section className="photos-content" aria-labelledby="photos-section-title">
      <div className="photos-content__inner">
        <header className="photos-content__header">
          <div className="photos-content__header-row">
            <MediaSectionHeaderIcon name="photos" />
            <h2 id="photos-section-title" className="photos-content__title">
              {sectionTitle}
            </h2>
          </div>
          <span className="photos-content__header-line" aria-hidden="true" />
        </header>

        {loading ? (
          <div className="photos-content__loading-wrap" aria-busy="true">
            <PhotoGalleryGridSkeleton />
            <p className="photos-content__loading" role="status">
              {t('common.loading')}
            </p>
          </div>
        ) : (
          <PhotoGalleryGrid items={items} />
        )}
      </div>
    </section>
  );
}

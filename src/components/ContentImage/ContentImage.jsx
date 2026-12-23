import { DEFAULT_CONTENT_IMAGE, withDefaultContentImage } from '@/lib/contentImage.js';

export default function ContentImage({
  src,
  alt = '',
  className = '',
  placeholderClassName = '',
  loading,
}) {
  const resolvedSrc = withDefaultContentImage(src);
  const isDefaultImage = resolvedSrc === DEFAULT_CONTENT_IMAGE;
  const imageClassName = [className, isDefaultImage ? placeholderClassName : ''].filter(Boolean).join(' ');

  return (
    <img
      src={resolvedSrc}
      alt={alt}
      className={imageClassName || undefined}
      loading={loading}
      onError={(event) => {
        const img = event.currentTarget;
        if (img.dataset.fallbackApplied === 'true') return;
        img.dataset.fallbackApplied = 'true';
        img.src = DEFAULT_CONTENT_IMAGE;
        if (placeholderClassName) {
          img.classList.add(placeholderClassName);
        }
      }}
    />
  );
}
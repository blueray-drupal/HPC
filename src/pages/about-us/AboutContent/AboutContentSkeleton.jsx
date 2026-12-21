import { useTranslation } from '@/i18n/useTranslation.js';
import './AboutContent.css';

function SkeletonBlock({ className }) {
  return <span className={['about-content-skeleton__block', className].filter(Boolean).join(' ')} />;
}

function TextMediaSkeleton() {
  return (
    <div className="about-content__grid about-content__grid--establishment">
      <div className="about-content-skeleton__text">
        <SkeletonBlock className="about-content-skeleton__line" />
        <SkeletonBlock className="about-content-skeleton__line" />
        <SkeletonBlock className="about-content-skeleton__line" />
        <SkeletonBlock className="about-content-skeleton__line about-content-skeleton__line--short" />
        <SkeletonBlock className="about-content-skeleton__line" />
        <SkeletonBlock className="about-content-skeleton__line about-content-skeleton__line--medium" />
      </div>
      <SkeletonBlock className="about-content-skeleton__media" />
    </div>
  );
}

function CardsSkeleton({ count = 3, className }) {
  return (
    <div className={['about-content-skeleton__cards', className].filter(Boolean).join(' ')}>
      {Array.from({ length: count }, (_, index) => (
        <article key={index} className="about-content-skeleton__card">
          <SkeletonBlock className="about-content-skeleton__icon" />
          <SkeletonBlock className="about-content-skeleton__line about-content-skeleton__line--medium" />
          <SkeletonBlock className="about-content-skeleton__line" />
          <SkeletonBlock className="about-content-skeleton__line" />
          <SkeletonBlock className="about-content-skeleton__line about-content-skeleton__line--short" />
        </article>
      ))}
    </div>
  );
}

export default function AboutContentSkeleton({ sectionId }) {
  const { t } = useTranslation();

  let body = <TextMediaSkeleton />;

  if (sectionId === 'vision') {
    body = <CardsSkeleton count={3} className="about-content-skeleton__cards--vision" />;
  } else if (sectionId === 'strategy') {
    body = <CardsSkeleton count={4} className="about-content-skeleton__cards--strategy" />;
  } else if (sectionId === 'council-duties' || sectionId === 'unit-duties') {
    body = <CardsSkeleton count={4} className="about-content-skeleton__cards--duties" />;
  } else if (sectionId === 'structure') {
    body = <SkeletonBlock className="about-content-skeleton__chart" />;
  }

  return (
    <section className="about-content" aria-busy="true" aria-labelledby="about-section-title">
      <div className="about-content__inner">
        <header className="about-content__header">
          <div className="about-content__header-row">
            <SkeletonBlock className="about-content-skeleton__header-icon" />
            <SkeletonBlock className="about-content-skeleton__title" />
          </div>
          <span className="about-content__header-line" aria-hidden="true" />
        </header>

        {body}

        <p className="about-content-skeleton__status" role="status">
          {t('common.loading')}
        </p>
      </div>
    </section>
  );
}

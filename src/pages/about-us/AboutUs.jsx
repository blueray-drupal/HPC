import { useMemo } from 'react';
import { Navigate, useParams } from 'react-router-dom';
import { localizedStaticFallback } from '@/services/api/languageContent.js';
import { useLanguage } from '@/hooks/useLanguage.js';
import { getAboutTabs } from '@/i18n/navigation.js';
import { getSimpleInnerHeroMeta } from '@/i18n/innerHero.js';
import {
  ABOUT_SECTIONS,
  DEFAULT_ABOUT_SECTION,
} from './aboutUsData.js';
import InnerHero from './InnerHero/InnerHero.jsx';
import AboutTabs from './AboutTabs/AboutTabs.jsx';
import AboutContent from './AboutContent/AboutContent.jsx';
import AboutContentSkeleton from './AboutContent/AboutContentSkeleton.jsx';
import { useAboutUs } from './useAboutUs.js';
import './AboutUs.css';

export default function AboutUs() {
  const { section = DEFAULT_ABOUT_SECTION } = useParams();
  const { language } = useLanguage();
  const hero = useMemo(() => getSimpleInnerHeroMeta(language, 'about.pageTitle'), [language]);
  const aboutTabs = getAboutTabs(language);
  const { data, loading } = useAboutUs();
  const sections = data ?? localizedStaticFallback(language, ABOUT_SECTIONS) ?? {};
  const isValidSection = aboutTabs.some((tab) => tab.id === section);

  if (!isValidSection) {
    return <Navigate to={`/about/${DEFAULT_ABOUT_SECTION}`} replace />;
  }

  const activeSection = sections[section];

  return (
    <div className="about-us-page">
      <InnerHero
        title={hero.title}
        breadcrumbs={hero.breadcrumbs}
        backgroundImage={hero.heroImage}
      />
      <AboutTabs />
      {loading ? (
        <AboutContentSkeleton sectionId={section} />
      ) : (
        <AboutContent section={activeSection} sectionId={section} />
      )}
    </div>
  );
}

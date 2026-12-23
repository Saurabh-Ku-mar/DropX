import React from 'react';
import {SeoLandingLayout} from '../components/SeoLandingLayout';
import {SEO_LANDING_PAGES, type LandingSlug} from '../data/landingPages';

export const SeoLandingPage: React.FC<{slug: LandingSlug}> = ({slug}) => {
  return <SeoLandingLayout data={SEO_LANDING_PAGES[slug]} />;
};

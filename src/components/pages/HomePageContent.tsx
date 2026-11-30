// src/components/pages/HomePageContent.tsx
// Interactive calculator content for homepage
// The section shell lives in src/app/page.tsx so hash navigation works server-side.
'use client';

import { memo } from 'react';
import { CalculatorContainer } from '@/components/organisms/CalculatorContainer';

const HomePageContent = memo(function HomePageContent() {
  return <CalculatorContainer />;
});

export default HomePageContent;

// src/components/templates/Layout.tsx
'use client';

import type React from 'react';
import { Suspense } from 'react';
import Footer from '@/components/molecules/Footer';
import CookieBanner from '@/components/organisms/CookieBanner';
import PWAInstallBanner from '@/components/organisms/PWAInstallBanner';
import SimpleNavbar from '@/components/organisms/SimpleNavbar';

interface LayoutProps {
  appVersion: string;
  children: React.ReactNode;
}

export function Layout({ appVersion, children }: LayoutProps): React.ReactElement {
  return (
    <div className='relative flex min-h-screen flex-col bg-background'>
      <div
        className='bg-elements pointer-events-none fixed inset-0 z-0 overflow-hidden'
        aria-hidden='true'
      >
        <div className='bg-grid absolute inset-0' />
      </div>

      {/* Skip to main content for screen readers */}
      <a href='#main-content' className='skip-link'>
        Skip to main content
      </a>

      {/* Navigation - Fixed at top */}
      <header>
        <SimpleNavbar />
      </header>

      {/* Main content with proper spacing for fixed navbar */}
      {/* biome-ignore lint/correctness/useUniqueElementIds: Static ID required for skip-link accessibility */}
      <main id='main-content' tabIndex={-1} className='relative flex-1' aria-label='Main Content'>
        {children}
      </main>

      {/* Footer - Template owns semantic <footer> tag */}
      <footer>
        <Footer appVersion={appVersion} />
      </footer>

      {/* Cookie Banner - GDPR Compliance */}
      <Suspense fallback={null}>
        <CookieBanner />
      </Suspense>
      <Suspense fallback={null}>
        <PWAInstallBanner />
      </Suspense>
    </div>
  );
}

export default Layout;

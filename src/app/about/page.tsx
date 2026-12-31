import { StructuredData } from '@/components/organisms/StructuredData';
import { SITE_URL } from '@/lib/metadata';
import { AboutPageContent } from './AboutPageContent';

export default function AboutPage() {
  return (
    <>
      <StructuredData
        type='breadcrumb'
        breadcrumbs={[
          { name: 'Home', url: SITE_URL },
          { name: 'About', url: `${SITE_URL}/about` },
        ]}
      />
      <AboutPageContent />
    </>
  );
}

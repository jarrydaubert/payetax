import type { ReactNode } from 'react';
import { generateMetadata } from '@/lib/metadata';

export const metadata = generateMetadata({
  title: 'About PayeTax | UK pay, tax and money',
  description:
    'Explore the UK take-home pay calculator, read TaxInsights and use Director Intelligence to compare pay, plan company cash and check records.',
  pathname: '/about',
});

export default function AboutLayout({ children }: { children: ReactNode }) {
  return children;
}

// src/app/tools/director-guide/page.tsx

import Link from 'next/link';
import { DirectorDashboard } from '@/components/organisms/DirectorGuide';
import { StructuredData } from '@/components/organisms/StructuredData';
import { CURRENT_TAX_YEAR_DISPLAY_SHORT } from '@/constants/freshness';
import { generateMetadata as generateBaseMetadata, SITE_URL } from '@/lib/metadata';
import { directorGuideFaqItems } from './faq';

export const metadata = generateBaseMetadata({
  title: `Director Intelligence | Salary & Dividend Calculator ${CURRENT_TAX_YEAR_DISPLAY_SHORT}`,
  description:
    'Free calculator for UK company directors. Compare salary and dividend scenarios and see estimated tax to set aside.',
  pathname: '/tools/director-guide',
});

export default function DirectorGuidePage() {
  const breadcrumbItems = [
    { name: 'Home', url: SITE_URL },
    { name: 'Tools', url: `${SITE_URL}/tools` },
    { name: 'Director Intelligence', url: `${SITE_URL}/tools/director-guide` },
  ];

  const softwareSchema = {
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: 'Director Salary & Dividend Calculator',
    description:
      'Compare salary and dividend scenarios for UK company directors. Shows Corporation Tax, Employer NI, and personal tax to set aside.',
    url: `${SITE_URL}/tools/director-guide`,
    applicationCategory: 'FinanceApplication',
    operatingSystem: 'Web Browser',
    offers: {
      '@type': 'Offer',
      price: '0',
      priceCurrency: 'GBP',
    },
  } as const;

  return (
    <>
      <StructuredData type='breadcrumb' breadcrumbs={breadcrumbItems} />
      <StructuredData type='calculator' data={softwareSchema} />
      <StructuredData type='faq' faqs={directorGuideFaqItems} />
      <StructuredData type='dataset' />
      <DirectorDashboard />
      <div className='mx-auto grid w-full max-w-5xl gap-8 px-4 pt-8 pb-12 sm:px-8 sm:pt-12'>
        {/* biome-ignore lint/correctness/useUniqueElementIds: Stable target for the deadlines shortcut. */}
        <section
          id='director-deadlines'
          tabIndex={-1}
          className='space-y-3 border-t border-border pt-6'
        >
          <h2 className='font-display text-3xl leading-tight font-semibold'>Tax and deadlines</h2>
          <p className='max-w-prose text-sm text-muted-foreground'>
            Use company records for payments and filings, payroll records for PAYE, and your
            personal tax account for Self Assessment. A planning estimate shows what to set aside.
            Check amounts due and payments already credited in the relevant account.
          </p>
          <p className='flex flex-wrap gap-x-5 gap-y-2 text-sm'>
            <Link
              className='text-primary underline underline-offset-4'
              href='/blog/director-tax-deadlines-2025-26'
            >
              Company, payroll and personal deadlines
            </Link>
            <Link
              className='text-primary underline underline-offset-4'
              href='/blog/director-tax-deadlines-2025-26#first-year-end-example'
            >
              Worked first year-end
            </Link>
          </p>
        </section>
        {/* biome-ignore lint/correctness/useUniqueElementIds: Stable target for the records shortcut. */}
        <section
          id='director-records'
          tabIndex={-1}
          className='space-y-3 border-t border-border pt-6'
        >
          <h2 className='font-display text-3xl leading-tight font-semibold'>Figures and records</h2>
          <ul className='grid gap-x-6 gap-y-2 text-sm text-muted-foreground sm:grid-cols-2'>
            <li>
              <strong className='text-foreground'>Sales and costs.</strong> Use the profit and loss
              statement or sales and expense records for the same company period.
            </li>
            <li>
              <strong className='text-foreground'>Pay and dividends.</strong> Check payroll,
              payslips and dividend records.
            </li>
            <li>
              <strong className='text-foreground'>Cash and commitments.</strong> Check your bank
              balance and unpaid bills.
            </li>
            <li>
              <strong className='text-foreground'>Tax already paid.</strong> Match HMRC balances and
              credits to bank payments for each period.
            </li>
          </ul>
          <details className='border-y border-border py-2'>
            <summary className='min-h-9 cursor-pointer py-2 text-sm font-semibold text-primary'>
              First, short or split accounts, or unsure which period to use?
            </summary>
            {/* biome-ignore lint/correctness/useUniqueElementIds: Stable target for period guidance links. */}
            <ol
              id='director-periods'
              tabIndex={-1}
              className='max-w-prose list-decimal space-y-2 pb-2 pl-5 text-sm text-muted-foreground'
            >
              <li>
                Check the start and end of each period in your HMRC business tax account. Compare
                these with your company accounts. One set of accounts can cover two Corporation Tax
                periods.{' '}
                <a
                  className='underline'
                  href='https://www.gov.uk/corporation-tax-accounting-period'
                >
                  Check your Corporation Tax periods
                </a>
              </li>
              <li>
                Check the Companies House accounts deadline separately from the HMRC return and
                payment deadlines. For split periods, check the payment reference for each period.{' '}
                <a
                  className='underline'
                  href='https://www.gov.uk/first-company-accounts-and-return'
                >
                  Check first accounts and returns
                </a>
              </li>
              <li>
                To check what is still owed, compare the tax computation and the balance for each
                HMRC period. Match bank payments and check which period HMRC applied each payment or
                credit to.{' '}
                <a
                  className='underline'
                  href='https://www.gov.uk/pay-corporation-tax/check-your-payment-has-been-received'
                >
                  Check if HMRC received a payment
                </a>
              </li>
            </ol>
          </details>
          <p className='flex flex-wrap gap-x-5 gap-y-2 text-sm'>
            <Link
              className='text-primary underline underline-offset-4'
              href='/blog/director-tax-deadlines-2025-26#first-year-end-example'
            >
              Worked first year-end
            </Link>
            <Link className='text-primary underline underline-offset-4' href='/#tax-calculator'>
              PAYE calculator
            </Link>
            <Link
              className='text-primary underline underline-offset-4'
              href='/tools/tax-code-decoder'
            >
              Tax code decoder
            </Link>
            <Link
              className='text-primary underline underline-offset-4'
              href='/tools/scottish-tax-calculator'
            >
              Scottish tax calculator
            </Link>
          </p>
        </section>
        <section className='space-y-3 border-t border-border pt-6'>
          <h2 className='font-display text-3xl leading-tight font-semibold'>
            Common director pay questions
          </h2>
          <div className='divide-y divide-border border-y border-border'>
            <details className='py-3'>
              <summary className='cursor-pointer font-medium text-primary'>
                What does the estimate cover?
              </summary>
              <p className='mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground'>
                The estimate compares salary and dividends for one director using the selected
                region and planning period. It uses annual dividend totals and excludes adjustments
                for short periods, Marriage Allowance, IR35, pension carry-forward and the Money
                Purchase Annual Allowance. Student loan figures can differ if other income includes
                rent, interest or dividends.
              </p>
              <p className='mt-2 text-sm text-muted-foreground'>
                Use the figures for planning and ask a qualified accountant about decisions specific
                to your circumstances.
              </p>
              <p className='mt-2 text-sm'>
                <Link
                  className='text-primary underline underline-offset-4'
                  href='/blog/director-salary-dividends-guide-2025-26#worked-example-60000-company-profit'
                >
                  Worked salary and dividends example
                </Link>
              </p>
            </details>
            {directorGuideFaqItems.map((item) => (
              <details key={item.question} className='py-3'>
                <summary className='cursor-pointer font-medium text-primary'>
                  {item.question}
                </summary>
                <p className='mt-2 max-w-prose text-sm leading-relaxed text-muted-foreground'>
                  {item.answer}
                </p>
              </details>
            ))}
          </div>
        </section>
      </div>
    </>
  );
}

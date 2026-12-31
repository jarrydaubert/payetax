// src/app/about/AboutPageContent.tsx
// Server Component - presentational only, no hooks or handlers.

import {
  ArrowRight,
  BookOpen,
  Calculator,
  CheckCircle2,
  FileText,
  Gauge,
  Lock,
  Scale,
  Workflow,
} from 'lucide-react';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { formatIsoDateForDisplay, RATES_LAST_VERIFIED } from '@/constants/freshness';
import { cn } from '@/lib/utils';

const EXAMPLES = [
  {
    eyebrow: 'Take-home pay',
    title: 'What would a pay rise mean for me?',
    body: 'Try your current salary and the new figure. Compare the estimates for the same pay period to see how much extra you could take home.',
    icon: Calculator,
  },
  {
    eyebrow: 'TaxInsights',
    title: 'Does an early payday matter?',
    body: 'Getting paid early for Christmas sounds simple. Our guide looks at which payday counts and what to check on your payslip and Universal Credit statement.',
    icon: BookOpen,
  },
  {
    eyebrow: 'Director Intelligence',
    title: 'What can my company afford?',
    body: 'Compare salary and dividends or plan this month’s cash draw. Check your bank balance, unpaid bills and the amounts you need to set aside.',
    icon: Scale,
  },
  {
    eyebrow: 'Privacy',
    title: 'Where do my figures go?',
    body: 'Interactive calculations run in your browser. If you choose to email your results, PayeTax sends your inputs to the server to prepare the email.',
    icon: Lock,
  },
];

const CHECKS = [
  'Check the tax year, region and pay period. A monthly estimate and a four-weekly payslip cover different lengths of time.',
  'Check your tax code against your payslip and confirm the pension method with your employer or scheme.',
  'For a company estimate, check the period covered by your sales and costs. Use your records to confirm what you’ve already paid.',
  'If a figure still looks wrong, check the relevant records or ask your employer or accountant for help.',
];

const TRUST_SUMMARY = [
  {
    label: 'Your pay',
    title: 'A steady-pay estimate',
    body: 'The calculator shows what your pay could look like if it stayed the same. A bonus or a payroll correction can change a particular payslip.',
  },
  {
    label: 'Rates checked',
    title: formatIsoDateForDisplay(RATES_LAST_VERIFIED),
    body: 'Tax bands and thresholds are tied back to HMRC and Revenue Scotland sources.',
  },
  {
    label: 'How it is tested',
    title: 'Worked examples',
    body: 'We check selected calculations against independently worked examples and test the figures shown after you select Calculate.',
  },
  {
    label: 'Limits',
    title: 'Guidance only',
    body: 'PayeTax is not financial advice and does not replace a qualified accountant for personal circumstances.',
  },
] as const;

const PROOF_LINKS = [
  {
    title: 'Compliance and sources',
    body: 'HMRC and Revenue Scotland references, assumptions, and calculation limits.',
    href: '/compliance',
    icon: FileText,
  },
  {
    title: 'Director Intelligence',
    body: 'Compare pay, plan company cash and find the records you need to check your figures and deadlines.',
    href: '/tools/director-guide',
    icon: Workflow,
  },
  {
    title: 'TaxInsights',
    body: 'A British publication about tax, money and work. Read practical guides and stories about the rules behind everyday decisions.',
    href: '/blog',
    icon: BookOpen,
  },
] as const;

export function AboutPageContent() {
  return (
    <div className='bg-ledger-grid min-h-screen bg-background'>
      <section className='border-b border-border/70 pt-24 pb-14 md:pt-28 md:pb-20'>
        <div className='container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
          <div className='grid gap-10 lg:grid-cols-[minmax(0,1.08fr)_minmax(320px,0.72fr)] lg:items-end'>
            <div className='min-w-0'>
              <p className='mb-4 text-xs font-semibold tracking-[0.32em] text-primary uppercase'>
                About PayeTax
              </p>
              <h1 className='font-display max-w-4xl text-5xl leading-[0.92] font-semibold tracking-tight text-foreground sm:text-6xl lg:text-7xl'>
                Make sense of your pay, tax and money.
              </h1>
              <p className='mt-6 max-w-2xl text-lg leading-8 text-foreground/75'>
                Estimate your take-home pay, explore the rules that shape your working life with
                TaxInsights, or use Director Intelligence to understand your limited company’s
                finances, records and obligations.
              </p>
              <div className='mt-8 flex flex-col gap-3 sm:flex-row'>
                <Button asChild size='touch' className='rounded-sm px-6'>
                  <Link href='/'>
                    Open calculator
                    <ArrowRight className='size-4' aria-hidden='true' />
                  </Link>
                </Button>
                <Button asChild size='touch' variant='outline' className='rounded-sm bg-card px-6'>
                  <Link href='/compliance'>View sources</Link>
                </Button>
              </div>
              <div className='mt-8 grid gap-px overflow-hidden border border-border bg-border sm:grid-cols-2'>
                {TRUST_SUMMARY.map((item) => (
                  <div key={item.label} className='bg-card p-4 sm:p-5'>
                    <p className='text-[0.68rem] font-semibold tracking-[0.24em] text-primary uppercase'>
                      {item.label}
                    </p>
                    <h2 className='font-display mt-2 text-xl leading-tight font-semibold text-foreground'>
                      {item.title}
                    </h2>
                    <p className='mt-2 text-sm leading-6 text-foreground/72'>{item.body}</p>
                  </div>
                ))}
              </div>
            </div>

            <aside className='min-w-0 border border-border bg-card p-5 sm:p-6'>
              <p className='text-xs font-semibold tracking-[0.28em] text-primary uppercase'>
                Using PayeTax
              </p>
              <div className='mt-5 grid gap-5'>
                <div>
                  <h2 className='font-display text-2xl font-semibold text-foreground'>
                    Start with a question
                  </h2>
                  <p className='mt-2 text-sm leading-6 text-foreground/75'>
                    How much will you take home? Why did your pay change? Which figures should you
                    check before paying yourself from your company?
                  </p>
                </div>
                <div className='border-t border-border pt-5'>
                  <h2 className='font-display text-2xl font-semibold text-foreground'>
                    When to seek advice
                  </h2>
                  <p className='mt-2 text-sm leading-6 text-foreground/75'>
                    PayeTax gives estimates and general guidance. For advice on your own
                    circumstances, speak to a qualified professional.
                  </p>
                </div>
              </div>
            </aside>
          </div>
        </div>
      </section>

      <section className='border-b border-border/70 py-12 md:py-16'>
        <div className='container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
          <div className='grid gap-px overflow-hidden border border-border bg-border md:grid-cols-4'>
            {EXAMPLES.map((note) => {
              const Icon = note.icon;
              return (
                <article key={note.title} className='min-w-0 bg-card p-5 sm:p-6'>
                  <Icon className='mb-6 size-5 text-primary' aria-hidden='true' />
                  <p className='text-xs font-semibold tracking-[0.24em] text-primary uppercase'>
                    {note.eyebrow}
                  </p>
                  <h2 className='font-display mt-3 text-2xl leading-tight font-semibold text-foreground'>
                    {note.title}
                  </h2>
                  <p className='mt-3 text-sm leading-6 text-foreground/70'>{note.body}</p>
                </article>
              );
            })}
          </div>
        </div>
      </section>

      <section className='border-b border-border/70 py-14 md:py-20'>
        <div className='container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
          <div className='grid gap-10 lg:grid-cols-[minmax(0,0.72fr)_minmax(0,1fr)]'>
            <div>
              <p className='text-xs font-semibold tracking-[0.32em] text-primary uppercase'>
                Checking your estimate
              </p>
              <h2 className='font-display mt-4 max-w-xl text-4xl leading-tight font-semibold text-foreground md:text-5xl'>
                Why might the figures differ?
              </h2>
              <p className='mt-5 max-w-xl leading-7 text-foreground/75'>
                Start with the period and the figures you used. A payslip reflects your payroll
                history. A company cash estimate depends on the money available and the bills still
                to pay.
              </p>
            </div>

            <div className='min-w-0 border border-border bg-card'>
              {CHECKS.map((rule, index) => (
                <div
                  key={rule}
                  className={cn(
                    'grid gap-4 border-border p-5 sm:grid-cols-[3rem_1fr] sm:p-6',
                    index !== CHECKS.length - 1 && 'border-b',
                  )}
                >
                  <span className='flex size-10 items-center justify-center border border-primary/35 bg-background font-mono text-sm text-primary'>
                    {String(index + 1).padStart(2, '0')}
                  </span>
                  <p className='leading-7 text-foreground/78'>{rule}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className='py-14 md:py-20'>
        <div className='container mx-auto max-w-7xl px-4 sm:px-6 lg:px-8'>
          <div className='grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(280px,0.42fr)]'>
            <div>
              <p className='text-xs font-semibold tracking-[0.32em] text-primary uppercase'>
                Explore PayeTax
              </p>
              <h2 className='font-display mt-4 text-4xl leading-tight font-semibold text-foreground md:text-5xl'>
                Where to go next
              </h2>
              <div className='mt-8 grid gap-px overflow-hidden border border-border bg-border md:grid-cols-3'>
                {PROOF_LINKS.map((item) => {
                  const Icon = item.icon;
                  return (
                    <Link
                      key={item.href}
                      href={item.href}
                      className='group min-w-0 bg-card p-5 transition-colors hover:bg-muted/35 focus:ring-2 focus:ring-primary/60 focus:outline-none sm:p-6'
                    >
                      <Icon className='size-5 text-primary' aria-hidden='true' />
                      <h3 className='font-display mt-5 text-2xl leading-tight font-semibold text-foreground'>
                        {item.title}
                      </h3>
                      <p className='mt-3 text-sm leading-6 text-foreground/70'>{item.body}</p>
                      <span className='mt-5 inline-flex items-center gap-2 text-sm font-medium text-primary'>
                        Open
                        <ArrowRight
                          className='size-4 transition-transform group-hover:translate-x-1'
                          aria-hidden='true'
                        />
                      </span>
                    </Link>
                  );
                })}
              </div>
            </div>

            <aside className='min-w-0 border border-primary/30 bg-card p-5 sm:p-6'>
              <Gauge className='size-5 text-primary' aria-hidden='true' />
              <h2 className='font-display mt-5 text-3xl leading-tight font-semibold text-foreground'>
                What we’re working towards
              </h2>
              <p className='mt-4 leading-7 text-foreground/75'>
                We want it to be easy to see why a figure changed, enjoyable to read about the rules
                behind it and clear which records to check next.
              </p>
              <ul className='mt-6 space-y-3'>
                {[
                  'Keep the figures and guidance up to date.',
                  'Explain the assumptions behind each estimate.',
                  'Choose improvements we can maintain.',
                ].map((item) => (
                  <li key={item} className='flex gap-3 text-sm leading-6 text-foreground/78'>
                    <CheckCircle2
                      className='mt-0.5 size-4 shrink-0 text-primary'
                      aria-hidden='true'
                    />
                    <span>{item}</span>
                  </li>
                ))}
              </ul>
            </aside>
          </div>
        </div>
      </section>
    </div>
  );
}

AboutPageContent.displayName = 'AboutPageContent';

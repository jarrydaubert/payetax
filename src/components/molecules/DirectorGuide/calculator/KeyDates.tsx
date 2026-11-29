// src/components/molecules/DirectorGuide/calculator/KeyDates.tsx
/**
 * Key Dates - Compact tax deadline display
 */
'use client';

import { Calendar, Download } from 'lucide-react';
import { useState } from 'react';
import { trackCalendarDownloaded } from '@/lib/directorGuideAnalytics';
import { CURRENT_TAX_YEAR, formatTaxYearDisplay, getCompanyDeadlines } from '@/lib/tax';
import {
  hasCurrentDirectorResults,
  useDirectorGuideStore,
  useStrategyComparison,
  useSubmittedDirectorForm,
} from '@/store/directorGuideStore';

const formatDate = (date: Date) =>
  date.toLocaleDateString('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });

const formatICSDate = (date: Date) => date.toISOString().slice(0, 10).replaceAll('-', '');

const escapeICSText = (value: string) =>
  value.replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\n/g, '\\n');

export function KeyDates() {
  const periodEnd = useSubmittedDirectorForm()?.accountingPeriodEnd ?? '';
  return <SubmittedKeyDates key={periodEnd} periodEnd={periodEnd} />;
}

function SubmittedKeyDates({ periodEnd }: { periodEnd: string }) {
  const comparison = useStrategyComparison();
  const [confirmed, setConfirmed] = useState(false);
  const companyDeadlines = getCompanyDeadlines(periodEnd);
  const confirmedDeadlines = confirmed ? companyDeadlines : null;
  const companyDates = confirmedDeadlines
    ? [
        {
          id: 'year-end',
          label: 'Accounting period end',
          date: confirmedDeadlines.periodEnd,
          description: 'End of the single full 12-month period confirmed for these reminders.',
        },
        {
          id: 'ct-payment',
          label: 'Corporation Tax payment (standard)',
          date: confirmedDeadlines.payment,
          description:
            'Standard due date for the confirmed accounting period, without instalments.',
        },
        {
          id: 'ct-return',
          label: 'Company Tax Return (standard)',
          date: confirmedDeadlines.filing,
          description: 'Standard filing date for the confirmed accounting period.',
        },
      ]
    : [];
  const personalDate = {
    id: 'self-assessment',
    label: `Self Assessment (${formatTaxYearDisplay(CURRENT_TAX_YEAR)})`,
    date: new Date(Date.UTC(Number(CURRENT_TAX_YEAR.split('-')[1]) + 1, 0, 31)),
    description: 'Standard online filing and payment if due. Check payments on account.',
  };

  const handleDownloadCalendar = () => {
    if (!confirmedDeadlines || typeof URL.createObjectURL !== 'function') return;
    const state = useDirectorGuideStore.getState();
    if (state.strategyComparison !== comparison || !hasCurrentDirectorResults(state)) return;

    const nowStamp = new Date()
      .toISOString()
      .replace(/[-:]/g, '')
      .replace(/\.\d{3}Z$/, 'Z');
    const events = [...companyDates, personalDate].flatMap(({ id, label, date, description }) => {
      const startDate = formatICSDate(date);
      const endDate = new Date(date);
      endDate.setUTCDate(endDate.getUTCDate() + 1);

      return [
        'BEGIN:VEVENT',
        `UID:${id}-${startDate}@payetax.co.uk`,
        `DTSTAMP:${nowStamp}`,
        `DTSTART;VALUE=DATE:${startDate}`,
        `DTEND;VALUE=DATE:${formatICSDate(endDate)}`,
        `SUMMARY:${escapeICSText(`PayeTax: ${label}`)}`,
        `DESCRIPTION:${escapeICSText(description)}`,
        'END:VEVENT',
      ];
    });

    const calendarData = [
      'BEGIN:VCALENDAR',
      'VERSION:2.0',
      'PRODID:-//PayeTax//Director Key Dates//EN',
      'CALSCALE:GREGORIAN',
      'METHOD:PUBLISH',
      ...events,
      'END:VCALENDAR',
      '',
    ].join('\r\n');

    const blob = new Blob([calendarData], {
      type: 'text/calendar;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `payetax-key-dates-${confirmedDeadlines.periodEnd.getUTCFullYear()}.ics`;
    link.click();
    URL.revokeObjectURL(url);
    trackCalendarDownloaded();
  };

  return (
    <div className='rounded-sm border border-border/60 bg-card p-4'>
      <div className='mb-3 flex items-center gap-2 text-muted-foreground'>
        <Calendar className='size-4' />
        <span className='text-sm font-medium'>Key Dates</span>
      </div>
      <div className='space-y-3 text-xs'>
        <div>
          <h3 className='font-medium'>Company</h3>
          {companyDeadlines && (
            <div className='mt-2 space-y-2 text-muted-foreground'>
              <p>Confirm to see standard dates and download reminders.</p>
              <label className='flex max-w-prose items-start gap-2'>
                <input
                  type='checkbox'
                  className='mt-0.5 size-4 shrink-0 accent-primary'
                  checked={confirmed}
                  onChange={(event) => setConfirmed(event.target.checked)}
                />
                <span>
                  I checked the start and end with HMRC. My regular annual accounts cover one full
                  12-month Corporation Tax period ending {formatDate(companyDeadlines.periodEnd)},
                  with no instalments or special filing deadline.
                </span>
              </label>
            </div>
          )}
          <div aria-live='polite'>
            {confirmedDeadlines && (
              <dl className='mt-2 grid grid-cols-2 gap-2 sm:grid-cols-3'>
                {companyDates.map(({ id, label, date }) => (
                  <div key={id}>
                    <dt className='text-muted-foreground'>{label}</dt>
                    <dd className='font-mono'>{formatDate(date)}</dd>
                  </div>
                ))}
              </dl>
            )}
          </div>
          {confirmedDeadlines && (
            <button
              type='button'
              onClick={handleDownloadCalendar}
              className='mt-2 inline-flex items-center gap-1.5 rounded-sm border border-primary/30 bg-primary/10 px-2 py-1 text-xs font-medium text-primary transition-colors hover:border-primary/40 hover:bg-primary/20'
            >
              <Download className='size-3.5' />
              Download .ics
            </button>
          )}
          {!companyDeadlines && (
            <p className='text-muted-foreground'>
              {periodEnd
                ? 'Correct the accounting period end to see company deadlines.'
                : 'For standard reminders, enter the period end from your HMRC account.'}
            </p>
          )}
          <p className='mt-1 text-muted-foreground'>
            First, short or split accounts, or unsure?{' '}
            <a className='underline' href='https://www.gov.uk/corporation-tax-accounting-period'>
              Check your Corporation Tax periods with HMRC
            </a>
          </p>
        </div>
        <div className='border-t border-border/60 pt-2'>
          <h3 className='font-medium'>{personalDate.label}</h3>
          <p className='font-mono'>{formatDate(personalDate.date)}</p>
          <p className='text-muted-foreground'>
            Usual online filing and payment date if due. Payments on account may also apply.
          </p>
        </div>
      </div>
    </div>
  );
}

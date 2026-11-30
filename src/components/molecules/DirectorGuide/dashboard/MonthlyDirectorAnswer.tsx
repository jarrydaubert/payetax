'use client';

import type { ReactNode } from 'react';
import type { SafeDrawResult } from '@/lib/tax';
import { cn, formatCurrency } from '@/lib/utils';

interface MonthlyDirectorAnswerProps {
  draw: SafeDrawResult;
  cashInBank: number;
  companyReserve: number;
  projectionStart: string;
  commitments?: number;
  spendingTarget: number;
  optionName?: string | null;
  profitWhatIfPercent: number;
  children?: ReactNode;
}

export function MonthlyDirectorAnswer({
  draw,
  cashInBank,
  companyReserve,
  projectionStart,
  commitments,
  spendingTarget,
  optionName,
  profitWhatIfPercent,
  children,
}: MonthlyDirectorAnswerProps) {
  return (
    <section
      aria-label='Monthly cash estimate'
      className='grid gap-4 rounded-sm border border-primary/35 bg-card p-4 sm:p-5 md:grid-cols-2 md:gap-6'
    >
      <div className='min-w-0 space-y-2'>
        <div>
          <h3 className='text-sm font-semibold'>Estimated draw this month</h3>
          <p className='font-mono text-3xl font-semibold break-words text-primary tabular-nums sm:text-4xl'>
            {formatCurrency(draw.safeMonthlyDraw)}
          </p>
          {optionName && <p className='text-sm font-medium'>{optionName}</p>}
        </div>
        {spendingTarget > 0 && (
          <p className='text-sm font-medium'>
            {draw.spendingShortfall > 0
              ? `${formatCurrency(draw.spendingShortfall)}/mo below your spending target of ${formatCurrency(spendingTarget)}`
              : `Meets your spending target of ${formatCurrency(spendingTarget)}.`}
          </p>
        )}
        <dl className='text-sm'>
          <div className='flex flex-wrap justify-between gap-x-3'>
            <dt>Required buffer</dt>
            <dd className='font-mono tabular-nums'>{formatCurrency(draw.requiredBuffer)}</dd>
          </div>
          <div className='flex flex-wrap justify-between gap-x-3'>
            <dt>Buffer status</dt>
            <dd className={cn('font-semibold', !draw.hasBufferShortfall && 'text-success')}>
              {draw.hasBufferShortfall ? `Shortfall ${formatCurrency(draw.shortfall)}` : 'On track'}
            </dd>
          </div>
        </dl>
        {draw.hasBufferShortfall && (
          <p className='border-l-2 border-warning bg-warning/10 py-1.5 pl-2 text-sm'>
            <strong>Cash buffer shortfall.</strong> Cash after the projected company tax and
            employer NI reserve and any extra commitments is below the required buffer. Consider
            reducing drawings or increasing runway cash.
          </p>
        )}
        {children}
      </div>
      <div className='min-w-0 space-y-1 text-sm'>
        <h4 className='font-semibold'>How your cash is used</h4>
        <p className='text-xs text-muted-foreground'>
          Company reserve covers the {projectionStart} to March projection.
        </p>
        <dl className='divide-y divide-border border-y border-border'>
          <CashRow label='Bank cash' value={formatCurrency(cashInBank)} />
          <CashRow
            label='Corporation Tax and employer NI reserve for the full projection'
            value={formatCurrency(companyReserve ? -companyReserve : 0)}
          />
          <CashRow
            label='Additional commitments'
            value={
              commitments === undefined
                ? 'Left blank · excluded'
                : formatCurrency(commitments ? -commitments : 0)
            }
          />
          <CashRow
            label='Operating buffer'
            value={formatCurrency(draw.requiredBuffer ? -draw.requiredBuffer : 0)}
          />
          <CashRow label='Cash left for a draw' value={formatCurrency(draw.cashBasedCeiling)} />
        </dl>
        <p className='text-xs text-muted-foreground'>
          Projected monthly take-home caps the draw at {formatCurrency(draw.taxBasedMonthlyDraw)}.{' '}
          {draw.cashBasedCeiling < draw.taxBasedMonthlyDraw && 'Available cash is the lower limit.'}
          {profitWhatIfPercent !== 0 &&
            ' Take-home and tax reserves use the simulated profit. The buffer uses your submitted monthly running costs.'}
        </p>
      </div>
    </section>
  );
}

function CashRow({ label, value }: { label: string; value: string }) {
  return (
    <div className='flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-1.5'>
      <dt>{label}</dt>
      <dd className='min-w-0 font-mono break-words tabular-nums'>{value}</dd>
    </div>
  );
}

'use client';

import { DIRECTOR_BUDGET_NOTE } from '@/lib/directorFinancialPresentation';
import { formatCurrency } from '@/lib/utils';
import { useSubmittedDirectorForm } from '@/store/directorGuideStore';
import { useActiveDirectorScenario } from './useActiveDirectorScenario';

export function TaxPots({
  compact = false,
  projection = false,
}: {
  compact?: boolean;
  projection?: boolean;
}) {
  const { financials } = useActiveDirectorScenario();
  const formData = useSubmittedDirectorForm();
  if (!financials) return null;

  const { companyTaxBudget, personalBudget, scenario } = financials;

  return (
    <section
      className='min-w-0 space-y-1 text-sm'
      aria-label='Projected company and personal budgets'
    >
      <p className='font-semibold'>Projected budgets</p>
      <dl className='divide-y divide-border border-y border-border'>
        <Budget
          title='Company tax and NI budget'
          amount={companyTaxBudget}
          showAverage={!projection}
        />
        <Budget
          title={
            scenario.studentLoan > 0 || formData?.studentLoanPlans.length
              ? 'Personal tax and student loan budget'
              : 'Personal tax budget'
          }
          amount={personalBudget}
          showAverage={!projection}
        />
      </dl>
      <p className='text-xs text-muted-foreground'>
        {compact
          ? 'Projected amounts before payments and credits. Check your records for amounts due.'
          : DIRECTOR_BUDGET_NOTE}
      </p>
    </section>
  );
}

function Budget({
  title,
  amount,
  showAverage,
}: {
  title: string;
  amount: number;
  showAverage: boolean;
}) {
  return (
    <div className='flex min-w-0 flex-wrap items-baseline justify-between gap-x-3 py-1.5'>
      <dt>{title}</dt>
      <dd className='min-w-0 text-right'>
        <span className='font-mono font-semibold break-words tabular-nums'>
          {formatCurrency(amount)}
        </span>
        {showAverage && (
          <span className='block text-xs text-muted-foreground'>
            {formatCurrency(amount / 12)}/mo average
          </span>
        )}
      </dd>
    </div>
  );
}

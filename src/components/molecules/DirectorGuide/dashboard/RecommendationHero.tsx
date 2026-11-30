'use client';

import type { ReactNode } from 'react';
import { TaxPots } from '@/components/molecules/DirectorGuide/calculator/TaxPots';
import { useActiveDirectorScenario } from '@/components/molecules/DirectorGuide/calculator/useActiveDirectorScenario';
import { cn, formatCurrency } from '@/lib/utils';

interface RecommendationHeroProps {
  className?: string;
  children?: ReactNode;
}

export function RecommendationHero({ className, children }: RecommendationHeroProps) {
  const {
    activeScenario,
    activeScenarioName,
    comparison,
    exploration,
    isRecommended,
    selectedStrategy,
  } = useActiveDirectorScenario();

  if (!activeScenario) return null;
  const currentPay = comparison?.strategies.yourSetup;
  const isHighestEligible =
    isRecommended &&
    exploration?.objective === 'maximizeTakeHome' &&
    exploration.objectiveReference !== null &&
    exploration.objectiveReference === selectedStrategy &&
    (!currentPay || currentPay.takeHome <= activeScenario.takeHome);

  return (
    <section
      aria-label='Estimated annual pay'
      className={cn('space-y-3 rounded-sm border border-primary/35 bg-card p-4 sm:p-5', className)}
    >
      <div className='grid gap-4 md:grid-cols-[1.1fr_1fr] md:gap-6'>
        <div className='min-w-0'>
          <h3 className='text-sm font-semibold text-foreground'>Estimated annual take-home</h3>
          <p className='font-mono text-3xl font-semibold break-words text-primary tabular-nums sm:text-4xl'>
            {formatCurrency(activeScenario.takeHome)}
          </p>
          <p className='mt-1 font-semibold'>
            {activeScenarioName}
            {exploration?.profitWhatIfPercent && !exploration.customSalaryScenario
              ? ' · Simulated company profit'
              : null}
          </p>
          <p className='text-sm text-muted-foreground'>
            {formatCurrency(activeScenario.salary)} salary +{' '}
            {formatCurrency(activeScenario.dividends)} dividends
          </p>
          <p className='text-sm text-muted-foreground'>
            Average {formatCurrency(activeScenario.takeHome / 12)} per month
          </p>
          {isHighestEligible && (
            <p className='text-sm text-muted-foreground'>
              Highest estimated take-home among the eligible modelled strategies.
            </p>
          )}
        </div>
        <TaxPots compact />
      </div>
      {children}
    </section>
  );
}

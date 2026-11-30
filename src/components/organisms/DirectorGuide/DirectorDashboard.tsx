'use client';

import { ArrowDown, Mail } from 'lucide-react';
import { useCallback, useEffect, useId, useRef, useState } from 'react';
import {
  KeyDates,
  PensionGapWarning,
  StrategyComparisonTable,
  TaxPots,
} from '@/components/molecules/DirectorGuide/calculator';
import { useActiveDirectorScenario } from '@/components/molecules/DirectorGuide/calculator/useActiveDirectorScenario';
import {
  DetailCards,
  DirectorWarnings,
  InputsPanel,
  RecommendationHero,
  SummaryCards,
  SurvivalModePanel,
} from '@/components/molecules/DirectorGuide/dashboard';
import { EmailResultsDialog } from '@/components/molecules/DirectorGuide/EmailResultsDialog';
import { useDirectorEmailUnavailableReason } from '@/components/molecules/DirectorGuide/useDirectorEmailUnavailableReason';
import {
  FigureStorageAlert,
  FigureStorageControls,
  LEGACY_RESTORE_SELECTOR,
} from '@/components/molecules/FigureStorageControls';
import { Button } from '@/components/ui/button';
import { TooltipProvider } from '@/components/ui/tooltip';
import { formatCurrencyInputValue } from '@/lib/currencyInput';
import {
  DIRECTOR_ANNUAL_COMPANY_BASIS,
  DIRECTOR_CURRENT_PERSONAL_TAX_BASIS,
  DIRECTOR_MONTHLY_COMPANY_BASIS,
} from '@/lib/directorFinancialPresentation';
import {
  trackCalculationRun,
  trackGuideStarted,
  trackResultsShown,
} from '@/lib/directorGuideAnalytics';
import { useFigureStorage } from '@/lib/figureStorage';
import { calculateSafeMonthlyDraw } from '@/lib/tax';
import { cn, formatCurrency } from '@/lib/utils';
import type { DirectorEmailInput } from '@/lib/validation/emailValidation';
import {
  type DirectorGuideMode,
  hasCurrentDirectorResults,
  useDirectorError,
  useDirectorGuideActions,
  useDirectorGuideStore,
  useHasDirectorInputErrors,
  useMonthlyModeOutput,
  useStrategyComparison,
  useSubmittedDirectorForm,
} from '@/store/directorGuideStore';

const shortcutClass =
  'flex min-h-11 items-center gap-2 py-2 text-left text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring';

export function DirectorDashboard() {
  const emailUnavailableId = useId();
  const inputsHeading = useRef<HTMLHeadingElement>(null);
  const storageControls = useRef<HTMLDivElement>(null);
  const hasLegacyFigures = useFigureStorage((state) => state.legacy);
  const resultsHeading = useRef<HTMLHeadingElement>(null);
  const [emailDialogOpen, setEmailDialogOpen] = useState(false);
  const formData = useSubmittedDirectorForm();
  const comparison = useStrategyComparison();
  const monthlyModeOutput = useMonthlyModeOutput();
  const { activeScenario, financials, isProfitWhatIfActive } = useActiveDirectorScenario();
  const hasInputErrors = useHasDirectorInputErrors();
  const calculationError = useDirectorError();
  const hasPreviousSubmission = useDirectorGuideStore((state) => state.strategyComparison !== null);
  const { calculate, reset, setMode } = useDirectorGuideActions();
  const monthlyDraw =
    formData?.mode === 'monthly' && monthlyModeOutput && financials
      ? calculateSafeMonthlyDraw({
          annualTakeHome: financials.scenario.takeHome,
          companyTaxReserve: financials.companyTaxBudget,
          monthsRemaining: monthlyModeOutput.monthsRemaining,
          cashInBank: formData.cashInBank,
          additionalCommittedCash: formData.additionalCommittedCash,
          minimumMonthlyDraw: formData.minimumMonthlyDraw,
          runwayMonths: formData.runwayMonths,
          monthlyExpenses: formData.monthlyExpenses,
        })
      : null;

  const emailUnavailableReason = useDirectorEmailUnavailableReason(
    'Calculate a current scenario before emailing results.',
    true,
  );
  const canEmail = emailUnavailableReason === null;
  const revenue =
    formData?.mode === 'monthly' ? monthlyModeOutput?.projectedRevenue : formData?.revenue;
  const expenses =
    formData?.mode === 'monthly' ? monthlyModeOutput?.projectedExpenses : formData?.expenses;
  const emailInput: DirectorEmailInput | null =
    formData && formData.region !== undefined && revenue !== undefined && expenses !== undefined
      ? {
          mode: formData.mode,
          region: formData.region,
          revenue,
          includesVat: formData.includesVat,
          expenses,
          lossesBroughtForward: formData.lossesBroughtForward,
          otherIncome: formData.otherIncome,
          employmentAllowance: formData.hasEmploymentAllowance,
          studentLoanPlans: formData.studentLoanPlans,
          pensionContribution: formData.isPensionAlreadyDeducted ? 0 : formData.pensionContribution,
          companyCarBIK: formData.companyCarBIK,
          associatedCompaniesCount: formData.associatedCompaniesCount,
          minimumSalaryRequirement: formData.minimumSalaryRequirement,
          hasOtherPAYEEmployment: formData.hasOtherPAYEEmployment,
          ytdSalary: formData.ytdSalary,
          ytdDividends: formData.ytdDividends,
          ytdDrawings: formData.ytdDrawings,
          yourSetupSalary: formData.yourSetupSalary,
          yourSetupDividends: formData.yourSetupDividends,
          monthlyIncome: formData.monthlyIncome,
          monthlyExpenses: formData.monthlyExpenses,
          contractStartMonth: formData.contractStartMonth,
          cashInBank: formData.cashInBank,
          minimumMonthlyDraw: formData.minimumMonthlyDraw,
          runwayMonths: formData.runwayMonths,
        }
      : null;

  const hasTrackedStart = useRef(false);
  const hasTrackedResults = useRef(false);

  // Track page load (once)
  useEffect(() => {
    if (!hasTrackedStart.current) {
      trackGuideStarted();
      hasTrackedStart.current = true;
    }
  }, []);

  const handleCalculate = useCallback(() => {
    trackCalculationRun();
    calculate();
    if (hasCurrentDirectorResults(useDirectorGuideStore.getState())) {
      requestAnimationFrame(() => {
        resultsHeading.current?.focus({ preventScroll: true });
        resultsHeading.current?.scrollIntoView({ block: 'start' });
      });
    }
  }, [calculate]);

  const openCalculator = (mode: DirectorGuideMode) => {
    setMode(mode);
    inputsHeading.current?.focus({ preventScroll: true });
    inputsHeading.current?.scrollIntoView({ block: 'start' });
  };

  // Track results shown (once per session, when comparison first becomes available)
  useEffect(() => {
    if (comparison && !hasTrackedResults.current) {
      trackResultsShown();
      hasTrackedResults.current = true;
    }
  }, [comparison]);

  // Handle reset
  const handleReset = useCallback(() => {
    hasTrackedResults.current = false;
    reset();
  }, [reset]);

  // Show results when calculation is complete (even for 0 or negative profit)
  const hasComparison = Boolean(comparison && formData);
  const isSurvivalMode = Boolean(comparison && comparison.grossProfit <= 0);
  const companyShortfall =
    activeScenario?.companyShortfall ?? comparison?.strategies.allDividends.companyShortfall ?? 0;
  const mix = comparison?.strategies.optimalMix;

  useEffect(() => {
    if (!canEmail) setEmailDialogOpen(false);
  }, [canEmail]);
  const openEmailDialog = useCallback(() => {
    const state = useDirectorGuideStore.getState();
    if (canEmail && state.strategyComparison === comparison && hasCurrentDirectorResults(state)) {
      setEmailDialogOpen(true);
    }
  }, [canEmail, comparison]);

  return (
    <TooltipProvider>
      <div className='mx-auto w-full max-w-5xl px-4 pt-4 sm:px-8 sm:pt-10'>
        <header className='mb-4 sm:mb-7'>
          <h1 className='font-display text-3xl leading-none font-semibold tracking-tight text-foreground sm:text-5xl'>
            Director Intelligence
          </h1>
          <p className='mt-2 text-sm text-muted-foreground sm:text-base'>
            Compare director pay and plan company cash.
          </p>
        </header>
        <nav
          aria-label='Director decisions'
          className='mb-4 grid grid-cols-2 gap-x-3 border-y border-border sm:mb-8 sm:grid-cols-4 sm:gap-x-5'
        >
          <button type='button' className={shortcutClass} onClick={() => openCalculator('annual')}>
            Compare my pay <ArrowDown aria-hidden='true' className='size-3.5 shrink-0' />
          </button>
          <button type='button' className={shortcutClass} onClick={() => openCalculator('monthly')}>
            Plan company cash <ArrowDown aria-hidden='true' className='size-3.5 shrink-0' />
          </button>
          <a className={shortcutClass} href='#director-deadlines'>
            Tax and deadlines <ArrowDown aria-hidden='true' className='size-3.5 shrink-0' />
          </a>
          <a className={shortcutClass} href='#director-records'>
            Check my figures <ArrowDown aria-hidden='true' className='size-3.5 shrink-0' />
          </a>
        </nav>
        {/* biome-ignore lint/correctness/useUniqueElementIds: Stable target for editing and guidance links. */}
        <section
          id='director-calculator'
          tabIndex={-1}
          className='rounded-sm border border-border bg-card px-3 py-4 sm:p-6'
          aria-label='Director calculator'
        >
          <h2
            ref={inputsHeading}
            tabIndex={-1}
            className='mb-2 text-xl leading-tight font-semibold sm:text-2xl'
          >
            Your numbers
          </h2>
          <FigureStorageAlert className='mb-3' />
          {hasLegacyFigures && (
            <Button
              type='button'
              variant='outline'
              size='touch'
              className='mb-3'
              onClick={() =>
                storageControls.current
                  ?.querySelector<HTMLElement>(LEGACY_RESTORE_SELECTOR)
                  ?.focus()
              }
            >
              Review saved figures
            </Button>
          )}
          <InputsPanel onReset={handleReset} onCalculate={handleCalculate} />
          <div ref={storageControls} className='mt-4'>
            <FigureStorageControls />
          </div>
        </section>

        <section aria-label='Director results' className='mt-7 sm:mt-10'>
          {(hasInputErrors || (!hasComparison && (calculationError || hasPreviousSubmission))) && (
            <p
              data-testid={hasInputErrors ? 'director-results-paused' : 'director-results-stale'}
              className='rounded-sm border border-warning/40 bg-card p-4 text-sm text-foreground'
            >
              {hasInputErrors
                ? 'Results are paused until every amount is valid. Check the amounts in Your Numbers.'
                : 'Select Calculate in Your Numbers to see current results.'}
            </p>
          )}
          {hasComparison && formData ? (
            <div className='space-y-6'>
              <div className='flex flex-wrap items-baseline justify-between gap-x-4 gap-y-2'>
                <h2
                  ref={resultsHeading}
                  tabIndex={-1}
                  className='font-display text-3xl leading-tight font-semibold sm:text-4xl'
                >
                  Your results
                </h2>
                <div className='flex flex-wrap gap-x-4 gap-y-2 text-sm font-medium text-primary'>
                  {!isSurvivalMode && (
                    <a className='underline underline-offset-4' href='#director-workings'>
                      View workings
                    </a>
                  )}
                  <a className='underline underline-offset-4' href='#director-calculator'>
                    Back to your numbers
                  </a>
                </div>
              </div>
              <p className='text-sm text-muted-foreground'>
                {formData.mode === 'monthly'
                  ? DIRECTOR_MONTHLY_COMPANY_BASIS
                  : DIRECTOR_ANNUAL_COMPANY_BASIS}{' '}
                {DIRECTOR_CURRENT_PERSONAL_TAX_BASIS}
              </p>
              {(formData.includesVat ||
                formData.hasOtherPAYEEmployment ||
                formData.pensionContribution > 0) && (
                <section
                  aria-label='About this estimate'
                  className='space-y-2 rounded-sm border border-border bg-card p-4 text-sm text-muted-foreground'
                  data-testid='director-estimate-notes'
                >
                  {formData.includesVat && (
                    <p>
                      An earlier entry was marked as including VAT. Check that the sales figure for
                      this estimate excludes any VAT you charged.
                    </p>
                  )}
                  {formData.hasOtherPAYEEmployment && (
                    <p>
                      This estimate applies the annual director National Insurance thresholds to pay
                      from this company. It assumes your other job has a separate National Insurance
                      calculation. Ask your payroll provider if your earnings must be combined, for
                      example if the employers carry on business in association, or if HMRC has
                      approved deferment. HMRC may refund contributions paid above the annual
                      maximum across jobs.
                    </p>
                  )}
                  {formData.pensionContribution > 0 && (
                    <p>
                      Company pension contributions count towards your annual allowance across all
                      your pensions. Going over your available allowance may mean a personal tax
                      charge, which is not included in this estimate. Unused allowance from the
                      previous three tax years may help; high income or some pension withdrawals can
                      reduce your allowance.
                    </p>
                  )}
                </section>
              )}
              {companyShortfall > 0 && (
                <p className='rounded-sm border border-warning/40 bg-card p-4 text-sm'>
                  Available company profit falls short of the Class 1A National Insurance bill by{' '}
                  {formatCurrency(companyShortfall)}. The full-year strategies have £0 available for
                  salary or dividends.
                </p>
              )}
              {mix && (mix.minimumSalaryShortfall ?? 0) > 0 && (
                <p className='rounded-sm border border-warning/40 bg-card p-4 text-sm'>
                  The highest affordable salary is {formatCurrency(mix.salary)}, which falls{' '}
                  {formatCurrency(mix.minimumSalaryShortfall ?? 0)} short of your minimum.
                </p>
              )}
              {isSurvivalMode ? (
                <>
                  <section data-director-section='director-survival' aria-label='Survival plan'>
                    <SurvivalModePanel />
                  </section>
                  <DirectorWarnings monthlyDraw={monthlyDraw} />
                  <section data-director-section='director-key-dates' aria-label='Key dates'>
                    <KeyDates />
                  </section>
                </>
              ) : (
                <>
                  {activeScenario && monthlyDraw && (
                    <section
                      className='space-y-3 rounded-sm border border-primary/25 bg-card p-4 sm:p-6'
                      aria-labelledby='director-draw-heading'
                    >
                      {/* biome-ignore lint/correctness/useUniqueElementIds: The route renders one submitted monthly estimate. */}
                      <h3
                        id='director-draw-heading'
                        className='text-sm font-semibold text-muted-foreground'
                      >
                        Estimated draw this month
                      </h3>
                      <p className='font-mono text-3xl leading-tight font-semibold break-words text-primary tabular-nums sm:text-4xl'>
                        {formatCurrencyInputValue(monthlyDraw.safeMonthlyDraw)}
                      </p>
                      <dl className='grid gap-x-5 gap-y-2 border-t border-border pt-3 text-sm sm:grid-cols-2'>
                        <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
                          <dt className='text-muted-foreground'>Required buffer</dt>
                          <dd className='font-mono font-medium tabular-nums'>
                            {formatCurrencyInputValue(monthlyDraw.requiredBuffer)}
                          </dd>
                        </div>
                        <div className='flex flex-wrap items-baseline justify-between gap-x-3 gap-y-1'>
                          <dt className='text-muted-foreground'>Buffer status</dt>
                          <dd
                            className={cn(
                              'font-medium',
                              !monthlyDraw.hasBufferShortfall && 'text-success',
                            )}
                          >
                            {monthlyDraw.hasBufferShortfall
                              ? `Shortfall ${formatCurrencyInputValue(monthlyDraw.shortfall)}`
                              : 'On track'}
                          </dd>
                        </div>
                      </dl>
                      {(monthlyDraw.hasBufferShortfall || monthlyDraw.spendingShortfall > 0) && (
                        <div className='space-y-1 rounded-sm border border-warning/45 bg-warning/10 p-3 text-sm text-foreground'>
                          {monthlyDraw.hasBufferShortfall && (
                            <p>
                              <strong>Cash Buffer Shortfall.</strong> Cash after the projected
                              company tax and employer NI reserve is below the required buffer.
                              Consider reducing drawings or increasing runway cash.
                            </p>
                          )}
                          {monthlyDraw.spendingShortfall > 0 && (
                            <p className='font-medium'>
                              {formatCurrencyInputValue(monthlyDraw.spendingShortfall)}/mo below
                              your spending target
                            </p>
                          )}
                        </div>
                      )}
                      <p className='text-sm text-muted-foreground'>
                        This estimate covers this month only. It uses bank cash after the buffer and
                        the Corporation Tax and employer NI reserve for the full projection period.
                        Projected monthly take-home caps the draw.{' '}
                        {formData.additionalCommittedCash === undefined
                          ? 'Additional commitments were left blank, so they are excluded.'
                          : `The estimate deducts ${formatCurrencyInputValue(formData.additionalCommittedCash)} in additional commitments.`}
                        {isProfitWhatIfActive &&
                          ' Take-home and tax reserves use the simulated profit. The buffer uses your submitted monthly running costs.'}
                      </p>
                    </section>
                  )}

                  <div data-director-section='director-recommendation'>
                    <RecommendationHero />
                  </div>

                  <DirectorWarnings monthlyDraw={monthlyDraw} />

                  <section data-director-section='director-summary' aria-label='Summary cards'>
                    <SummaryCards
                      monthlyDraw={activeScenario ? monthlyDraw?.safeMonthlyDraw : undefined}
                    />
                  </section>

                  <section
                    data-director-section='director-strategy'
                    aria-label='Strategy comparison'
                  >
                    <StrategyComparisonTable />
                  </section>

                  {/* biome-ignore lint/correctness/useUniqueElementIds: Stable target for the results link. */}
                  <section
                    id='director-workings'
                    tabIndex={-1}
                    data-director-section='director-details'
                    aria-label='Detailed breakdowns'
                  >
                    <DetailCards />
                  </section>

                  <section aria-label='Projected company and personal budgets'>
                    <TaxPots />
                  </section>

                  <section aria-label='Pension gap warning'>
                    <PensionGapWarning />
                  </section>

                  <section data-director-section='director-key-dates' aria-label='Key dates'>
                    <KeyDates />
                  </section>
                </>
              )}

              {/* Email CTA Banner */}
              <div className='mt-8 rounded-sm border border-primary/25 bg-card p-6'>
                <div className='flex flex-col items-center justify-between gap-4 sm:flex-row'>
                  <div className='text-center sm:text-left'>
                    <h3 className='mb-1 text-lg font-semibold text-foreground'>
                      Save this breakdown for your records
                    </h3>
                    <p className='text-sm text-muted-foreground'>
                      Get a full tax strategy report emailed to you - perfect for sharing with your
                      accountant.
                    </p>
                  </div>
                  <Button
                    onClick={openEmailDialog}
                    disabled={!canEmail}
                    aria-describedby={emailUnavailableReason ? emailUnavailableId : undefined}
                    variant='outline'
                    className='flex shrink-0 items-center gap-2 px-6 py-3 font-semibold'
                  >
                    <Mail className='size-4' aria-hidden='true' />
                    Email My Results
                  </Button>
                </div>
                {emailUnavailableReason && (
                  <p
                    id={emailUnavailableId}
                    role='status'
                    aria-label='Email availability'
                    className='mt-3 text-sm text-muted-foreground'
                  >
                    {emailUnavailableReason}
                  </p>
                )}
              </div>
            </div>
          ) : null}
        </section>
      </div>

      {/* Email Results Dialog */}
      <EmailResultsDialog
        open={emailDialogOpen && canEmail}
        onOpenChange={setEmailDialogOpen}
        comparison={comparison}
        emailInput={emailInput}
        unavailableReason={emailUnavailableReason}
      />
    </TooltipProvider>
  );
}

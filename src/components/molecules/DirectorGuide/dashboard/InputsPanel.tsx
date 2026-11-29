/**
 * Inputs Panel - Left panel with all calculator inputs
 *
 * Based on the Director Intelligence product spec.
 * Organized into: Core Inputs, Your Situation, Advanced Options.
 */
'use client';

import { ChevronDown, ChevronUp, RotateCcw } from 'lucide-react';
import { useEffect, useId, useState } from 'react';
import { CurrencyInput, type CurrencyInputInvalidDraft } from '@/components/atoms/CurrencyInput';
import { LabelTooltip } from '@/components/atoms/LabelTooltip';
import { SalarySlider } from '@/components/molecules/DirectorGuide/calculator/SalarySlider';
import { AccountingPeriodEndInput } from '@/components/molecules/DirectorGuide/inputs/AccountingPeriodEndInput';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Switch } from '@/components/ui/switch';
import { DIRECTOR_REVENUE_BASIS } from '@/config/inputTooltips';
import { CURRENT_TAX_YEAR, type StudentLoanPlan, TAX_RATES } from '@/constants/taxRates';
import { formatCurrencyInputValue } from '@/lib/currencyInput';
import {
  DIRECTOR_CURRENT_PERSONAL_TAX_BASIS,
  DIRECTOR_MONTHLY_COMPANY_BASIS,
} from '@/lib/directorFinancialPresentation';
import { trackStrategySelected } from '@/lib/directorGuideAnalytics';
import { roundToPence } from '@/lib/tax';
import { getAvailableDirectorStudentLoanPlans } from '@/lib/tax/studentLoanPlans';
import { cn } from '@/lib/utils';
import type { Region } from '@/lib/validation/directorValidation';
import {
  type DirectorInputField,
  type DirectorStrategyKey,
  type DirectorValidationField,
  hasUnappliedYourSetup,
  UNAPPLIED_SETUP_ERROR,
  useDirectorError,
  useDirectorFormSlice,
  useDirectorGuideActions,
  useDirectorGuideStore,
  useDirectorInputErrors,
  useDirectorInputRevision,
  useDirectorValidationSummary,
  useIsCalculating,
  useSliderSalary,
} from '@/store/directorGuideStore';

const TAX_YEAR = CURRENT_TAX_YEAR;
const rates = TAX_RATES[TAX_YEAR];
if (!rates) {
  throw new Error(`Tax rates not found for year: ${TAX_YEAR}`);
}

// Shared input styling
const INPUT_CLASS =
  'border-border/40 bg-card font-mono text-foreground placeholder:text-muted-foreground focus:border-primary';
const SECTION_HEADING_CLASS =
  'mb-4 font-semibold text-muted-foreground text-xs uppercase tracking-[0.08em]';

/** Currency fields inside Advanced Options. */
const ADVANCED_CURRENCY_FIELDS: readonly DirectorInputField[] = [
  'pensionContribution',
  'companyCarBIK',
  'lossesBroughtForward',
  'minimumSalaryRequirement',
];
/** Currency fields Quick Start hides (all still used in the calculation). */
const DETAIL_CURRENCY_FIELDS: readonly DirectorInputField[] = [
  'ytdSalary',
  'ytdDividends',
  'ytdDrawings',
  'otherIncome',
  ...ADVANCED_CURRENCY_FIELDS,
];

interface InputsPanelProps {
  onReset?: () => void;
  onCalculate?: () => void;
  className?: string;
}

const STUDENT_LOAN_PLAN_SHORT_LABELS: Record<StudentLoanPlan, string> = {
  plan1: 'Plan 1',
  plan2: 'Plan 2',
  plan4: 'Plan 4',
  plan5: 'Plan 5',
  postgrad: 'Postgrad',
};

export function InputsPanel({ onReset, onCalculate, className }: InputsPanelProps) {
  const baseId = useId();
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [quickStartMode, setQuickStartMode] = useState(true);
  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const inputRevision = useDirectorInputRevision();
  const inputErrors = useDirectorInputErrors();
  const yourSetupDraft = useDirectorGuideStore((state) => state.yourSetupDraft);
  const yourSetupRevision = useDirectorGuideStore((state) => state.yourSetupRevision);
  const hasYourSetupDraftChanges = useDirectorGuideStore(hasUnappliedYourSetup);
  const calculationError = useDirectorError();
  const {
    hasSummaryAttempt,
    fields: validationFields,
    requiresSetupDecision,
  } = useDirectorValidationSummary();
  const isCalculating = useIsCalculating();
  const calculationErrorId = `${baseId}-calculation-error`;
  const revenueBasisId = `${baseId}-revenue-basis`;

  const formData = useDirectorFormSlice((formData) => ({
    mode: formData.mode,
    region: formData.region,
    revenue: formData.revenue,
    includesVat: formData.includesVat,
    expenses: formData.expenses,
    ytdSalary: formData.ytdSalary,
    ytdDividends: formData.ytdDividends,
    ytdDrawings: formData.ytdDrawings,
    otherIncome: formData.otherIncome,
    hasOtherPAYEEmployment: formData.hasOtherPAYEEmployment,
    studentLoanPlans: formData.studentLoanPlans,
    pensionContribution: formData.pensionContribution,
    isPensionAlreadyDeducted: formData.isPensionAlreadyDeducted,
    companyCarBIK: formData.companyCarBIK,
    associatedCompaniesCount: formData.associatedCompaniesCount,
    hasEmploymentAllowance: formData.hasEmploymentAllowance,
    lossesBroughtForward: formData.lossesBroughtForward,
    minimumSalaryRequirement: formData.minimumSalaryRequirement,
    yourSetupSalary: formData.yourSetupSalary,
    yourSetupDividends: formData.yourSetupDividends,
    monthlyIncome: formData.monthlyIncome,
    monthlyExpenses: formData.monthlyExpenses,
    contractStartMonth: formData.contractStartMonth,
    cashInBank: formData.cashInBank,
    additionalCommittedCash: formData.additionalCommittedCash,
    minimumMonthlyDraw: formData.minimumMonthlyDraw,
    runwayMonths: formData.runwayMonths,
  }));
  const actions = useDirectorGuideActions();
  const isMonthlyMode = formData.mode === 'monthly';
  const selectedRegion = formData.region ?? '';
  const revenueBasis = (
    <div id={revenueBasisId} className='space-y-1 text-xs text-muted-foreground'>
      <p>{DIRECTOR_REVENUE_BASIS}</p>
      {formData.includesVat && (
        <p>
          Your saved figures were marked as including VAT. Check this amount before calculating.
        </p>
      )}
    </div>
  );

  const validityFor = (field: DirectorInputField) => (invalid: CurrencyInputInvalidDraft | null) =>
    actions.setInputError(field, invalid);

  const yourSetupInput = { ...formData, ...yourSetupDraft };
  const canApplyYourSetup =
    hasYourSetupDraftChanges && !(inputErrors.yourSetupSalary || inputErrors.yourSetupDividends);
  const canClearYourSetup =
    hasYourSetupDraftChanges ||
    formData.yourSetupSalary !== undefined ||
    formData.yourSetupDividends !== undefined;

  const handleCalculate = () => {
    if (hasYourSetupDraftChanges) setQuickStartMode(false);
    onCalculate?.();
    if (useDirectorGuideStore.getState().fieldValidationSummary) {
      setFocusTarget(calculationErrorId);
    }
  };

  useEffect(() => {
    if (!focusTarget) return;
    const target = document.getElementById(focusTarget);
    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: focusTarget === calculationErrorId ? 'nearest' : 'center' });
    setFocusTarget(null);
  }, [focusTarget, calculationErrorId]);

  // Detailed amounts hidden by Quick Start or a collapsed Advanced panel still feed the result, so
  // invalid text in them must stay visible somewhere and keep results paused.
  const advancedHasErrors = ADVANCED_CURRENCY_FIELDS.some((field) => inputErrors[field]);
  const hasHiddenInputErrors =
    quickStartMode && DETAIL_CURRENCY_FIELDS.some((field) => inputErrors[field]);

  // Open Advanced Options when one of its amounts is invalid, and leave it open: closing it again
  // the moment the amount becomes valid would unmount the field being typed in.
  useEffect(() => {
    if (advancedHasErrors) setAdvancedOpen(true);
  }, [advancedHasErrors]);

  const hiddenDetailLabels = [
    formData.ytdSalary > 0 || inputErrors.ytdSalary ? 'YTD salary' : null,
    formData.ytdDividends > 0 || inputErrors.ytdDividends ? 'YTD dividends' : null,
    formData.ytdDrawings > 0 || inputErrors.ytdDrawings ? 'other drawings' : null,
    formData.otherIncome > 0 || inputErrors.otherIncome ? 'other income' : null,
    formData.hasOtherPAYEEmployment ? 'other PAYE employment' : null,
    formData.studentLoanPlans.length > 0 ? 'student loans' : null,
    formData.pensionContribution > 0 || inputErrors.pensionContribution ? 'pension' : null,
    formData.companyCarBIK > 0 || inputErrors.companyCarBIK ? 'company car BIK' : null,
    formData.associatedCompaniesCount !== 1 ? 'associated companies' : null,
    formData.hasEmploymentAllowance ? 'Employment Allowance' : null,
    formData.lossesBroughtForward > 0 || inputErrors.lossesBroughtForward
      ? 'losses brought forward'
      : null,
    formData.minimumSalaryRequirement !== undefined || inputErrors.minimumSalaryRequirement
      ? 'minimum salary'
      : null,
    formData.yourSetupSalary !== undefined || formData.yourSetupDividends !== undefined
      ? 'your setup comparison'
      : null,
  ].filter((label): label is string => Boolean(label));
  const hasHiddenDetails = quickStartMode && hiddenDetailLabels.length > 0;
  const hiddenDetailSummary = hiddenDetailLabels.slice(0, 3).join(', ');

  const handleReviewHiddenDetails = () => {
    setQuickStartMode(false);
    setAdvancedOpen(true);
  };

  const handleClearHiddenDetails = () => {
    actions.setYtdSalary(0);
    actions.setYtdDividends(0);
    actions.setYtdDrawings(0);
    actions.setOtherIncome(0);
    actions.setHasOtherPAYEEmployment(false);
    actions.setStudentLoanPlans([]);
    actions.setPensionContribution(0);
    actions.setIsPensionAlreadyDeducted(false);
    actions.setCompanyCarBIK(0);
    actions.setAssociatedCompaniesCount(1);
    actions.setHasEmploymentAllowance(false);
    actions.setLossesBroughtForward(0);
    actions.setMinimumSalaryRequirement(undefined);
    for (const field of DETAIL_CURRENCY_FIELDS) actions.setInputError(field, null);
    actions.clearYourSetup();
  };

  const handleReset = () => {
    if (onReset) {
      onReset();
      return;
    }
    actions.reset();
  };

  // Generate unique IDs for fields
  const ids = {
    mode: `${baseId}-mode`,
    revenue: `${baseId}-revenue`,
    monthlyIncome: `${baseId}-monthly-income`,
    monthlyExpenses: `${baseId}-monthly-expenses`,
    contractStartMonth: `${baseId}-contract-start-month`,
    cashInBank: `${baseId}-cash-in-bank`,
    additionalCommittedCash: `${baseId}-additional-committed-cash`,
    minimumMonthlyDraw: `${baseId}-minimum-monthly-draw`,
    runwayMonths: `${baseId}-runway-months`,
    expenses: `${baseId}-expenses`,
    region: `${baseId}-region`,
    accountingPeriodEnd: `${baseId}-accounting-period-end`,
    ytdSalary: `${baseId}-ytd-salary`,
    ytdDividends: `${baseId}-ytd-dividends`,
    ytdDrawings: `${baseId}-ytd-drawings`,
    otherIncome: `${baseId}-other-income`,
    otherPaye: `${baseId}-other-paye`,
    advancedPanel: `${baseId}-advanced`,
    employmentAllowance: `${baseId}-ea`,
    pension: `${baseId}-pension`,
    pensionDeducted: `${baseId}-pension-deducted`,
    carBik: `${baseId}-car-bik`,
    associatedCompanies: `${baseId}-associated-companies`,
    losses: `${baseId}-losses`,
    minSalary: `${baseId}-min-salary`,
    yourSalary: `${baseId}-your-salary`,
    yourDividends: `${baseId}-your-dividends`,
  };

  const validationFieldControls: Record<DirectorValidationField, [string, string]> = {
    revenue: [ids.revenue, 'Annual Revenue'],
    expenses: [ids.expenses, 'Business Expenses'],
    monthlyIncome: [ids.monthlyIncome, 'Monthly Contract Income'],
    monthlyExpenses: [ids.monthlyExpenses, 'Monthly Business Expenses'],
    contractStartMonth: [ids.contractStartMonth, 'Contract Start Month'],
    cashInBank: [ids.cashInBank, 'Cash In Bank'],
    additionalCommittedCash: [ids.additionalCommittedCash, 'Additional committed cash'],
    minimumMonthlyDraw: [ids.minimumMonthlyDraw, 'Minimum Monthly Draw'],
    region: [ids.region, 'Income Tax Region'],
    accountingPeriodEnd: [ids.accountingPeriodEnd, 'Company Accounting Period End'],
    ytdSalary: [ids.ytdSalary, 'YTD Salary'],
    ytdDividends: [ids.ytdDividends, 'YTD Dividends'],
    ytdDrawings: [ids.ytdDrawings, 'Other Drawings'],
    otherIncome: [ids.otherIncome, 'Other Personal Income'],
    pensionContribution: [ids.pension, 'Employer Pension'],
    companyCarBIK: [ids.carBik, 'Company Car BIK'],
    lossesBroughtForward: [ids.losses, 'Losses Brought Forward'],
    minimumSalaryRequirement: [ids.minSalary, 'Minimum Salary'],
    yourSetupSalary: [ids.yourSalary, 'Your Current Salary'],
    yourSetupDividends: [ids.yourDividends, 'Your Current Dividends'],
  };
  const fieldsToReview = (Object.keys(validationFieldControls) as DirectorValidationField[]).filter(
    (field) => validationFields.includes(field),
  );
  const fieldCount = fieldsToReview.length;
  const calculationMessage = requiresSetupDecision
    ? UNAPPLIED_SETUP_ERROR
    : !hasSummaryAttempt || calculationError === 'Calculation failed'
      ? calculationError
      : null;

  const focusValidationField = (field: DirectorValidationField, id: string) => {
    if (
      DETAIL_CURRENCY_FIELDS.some((detailField) => detailField === field) ||
      field === 'yourSetupSalary' ||
      field === 'yourSetupDividends'
    ) {
      setQuickStartMode(false);
    }
    if (ADVANCED_CURRENCY_FIELDS.some((advancedField) => advancedField === field)) {
      setAdvancedOpen(true);
    }
    setFocusTarget(id);
  };

  return (
    // Keyed so a store reset remounts every field and discards any unparsed text.
    <aside
      key={inputRevision}
      className={cn('flex h-full flex-col bg-background px-5 py-6', className)}
    >
      {/* Section: Mode */}
      <Section title='Mode'>
        <fieldset aria-labelledby={ids.mode}>
          <legend id={ids.mode} className='sr-only'>
            Input mode
          </legend>
          <div className='grid grid-cols-2 gap-2 rounded-sm border border-border/40 bg-background p-1'>
            <button
              type='button'
              onClick={() => actions.setMode('annual')}
              className={cn(
                'rounded-md px-3 py-2 text-sm transition-colors',
                !isMonthlyMode
                  ? 'bg-primary/20 font-medium text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              aria-pressed={!isMonthlyMode}
            >
              Annual
            </button>
            <button
              type='button'
              onClick={() => actions.setMode('monthly')}
              className={cn(
                'rounded-md px-3 py-2 text-sm transition-colors',
                isMonthlyMode
                  ? 'bg-primary/20 font-medium text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              aria-pressed={isMonthlyMode}
            >
              Monthly
            </button>
          </div>
        </fieldset>
      </Section>

      <Section title='Input Path'>
        <fieldset aria-label='Input path'>
          <div className='grid grid-cols-2 gap-2 rounded-sm border border-border/40 bg-background p-1'>
            <button
              type='button'
              onClick={() => setQuickStartMode(true)}
              className={cn(
                'rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors',
                quickStartMode
                  ? 'bg-primary/20 font-medium text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              aria-pressed={quickStartMode}
            >
              Quick Start
            </button>
            <button
              type='button'
              onClick={() => setQuickStartMode(false)}
              className={cn(
                'rounded-md px-3 py-2 text-sm whitespace-nowrap transition-colors',
                !quickStartMode
                  ? 'bg-primary/20 font-medium text-primary'
                  : 'text-muted-foreground hover:text-foreground',
              )}
              aria-pressed={!quickStartMode}
            >
              Full Inputs
            </button>
          </div>
        </fieldset>
      </Section>

      {/* Section: Core Inputs */}
      <Section title='Your Company'>
        <p className='text-xs text-muted-foreground'>
          {isMonthlyMode
            ? DIRECTOR_MONTHLY_COMPANY_BASIS
            : 'Use sales and business costs for the same full 12-month Corporation Tax accounting period. Find both in your profit and loss statement or your sales and cost records.'}{' '}
          {DIRECTOR_CURRENT_PERSONAL_TAX_BASIS}
        </p>
        {isMonthlyMode ? (
          <>
            <Field
              label='Monthly Contract Income'
              id={ids.monthlyIncome}
              tooltipFieldName='directorMonthlyIncome'
            >
              <CurrencyInput
                key='monthlyIncome'
                id={ids.monthlyIncome}
                value={formData.monthlyIncome}
                onValueChange={actions.setMonthlyIncome}
                onValidityChange={validityFor('monthlyIncome')}
                invalidDraft={inputErrors.monthlyIncome}
                aria-describedby={revenueBasisId}
                placeholder='£0'
                className={INPUT_CLASS}
              />
              {revenueBasis}
            </Field>

            <Field
              label='Monthly Business Expenses'
              id={ids.monthlyExpenses}
              tooltipFieldName='directorMonthlyExpenses'
            >
              <CurrencyInput
                key='monthlyExpenses'
                id={ids.monthlyExpenses}
                value={formData.monthlyExpenses}
                onValueChange={actions.setMonthlyExpenses}
                onValidityChange={validityFor('monthlyExpenses')}
                invalidDraft={inputErrors.monthlyExpenses}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>

            <Field
              label='Contract Start Month'
              id={ids.contractStartMonth}
              tooltipFieldName='directorContractStartMonth'
            >
              <Select
                value={String(formData.contractStartMonth)}
                onValueChange={(value) => actions.setContractStartMonth(Number(value))}
              >
                <SelectTrigger
                  id={ids.contractStartMonth}
                  className='border-border/40 bg-card text-foreground'
                >
                  <SelectValue placeholder='Select month' />
                </SelectTrigger>
                <SelectContent className='border-border bg-card'>
                  <SelectItem value='4'>April</SelectItem>
                  <SelectItem value='5'>May</SelectItem>
                  <SelectItem value='6'>June</SelectItem>
                  <SelectItem value='7'>July</SelectItem>
                  <SelectItem value='8'>August</SelectItem>
                  <SelectItem value='9'>September</SelectItem>
                  <SelectItem value='10'>October</SelectItem>
                  <SelectItem value='11'>November</SelectItem>
                  <SelectItem value='12'>December</SelectItem>
                  <SelectItem value='1'>January</SelectItem>
                  <SelectItem value='2'>February</SelectItem>
                  <SelectItem value='3'>March</SelectItem>
                </SelectContent>
              </Select>
            </Field>

            <Field label='Cash In Bank' id={ids.cashInBank} tooltipFieldName='directorCashInBank'>
              <CurrencyInput
                key='cashInBank'
                id={ids.cashInBank}
                value={formData.cashInBank}
                onValueChange={(value) => actions.setCashInBank(value ?? 0)}
                onValidityChange={validityFor('cashInBank')}
                invalidDraft={inputErrors.cashInBank}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>

            <Field label='Additional committed cash' id={ids.additionalCommittedCash}>
              <CurrencyInput
                key='additionalCommittedCash'
                id={ids.additionalCommittedCash}
                value={formData.additionalCommittedCash}
                onValueChange={actions.setAdditionalCommittedCash}
                onValidityChange={validityFor('additionalCommittedCash')}
                invalidDraft={inputErrors.additionalCommittedCash}
                placeholder='Optional'
                aria-describedby={`${ids.additionalCommittedCash}-help`}
                className={INPUT_CLASS}
              />
              <p
                id={`${ids.additionalCommittedCash}-help`}
                className='text-xs text-muted-foreground'
              >
                Enter unpaid amounts you need to set aside now, such as a one-off bill. Leave out
                payments already made, costs covered by your buffer, and Corporation Tax or employer
                NI covered by the estimate.
              </p>
            </Field>

            <Field
              label='Minimum Monthly Draw'
              id={ids.minimumMonthlyDraw}
              tooltipFieldName='directorMinimumMonthlyDraw'
            >
              <CurrencyInput
                key='minimumMonthlyDraw'
                id={ids.minimumMonthlyDraw}
                value={formData.minimumMonthlyDraw}
                onValueChange={(value) => actions.setMinimumMonthlyDraw(value ?? 0)}
                onValidityChange={validityFor('minimumMonthlyDraw')}
                invalidDraft={inputErrors.minimumMonthlyDraw}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>

            <Field
              label='Runway Target (months)'
              id={ids.runwayMonths}
              tooltipFieldName='directorRunwayMonths'
            >
              <Input
                id={ids.runwayMonths}
                type='number'
                min={0}
                max={36}
                value={String(formData.runwayMonths)}
                onChange={(e) => actions.setRunwayMonths(Number(e.target.value))}
                placeholder='3'
                className={INPUT_CLASS}
              />
            </Field>
          </>
        ) : (
          <>
            <Field label='Annual Revenue' id={ids.revenue} tooltipFieldName='directorRevenue'>
              <CurrencyInput
                key='revenue'
                id={ids.revenue}
                data-testid='director-revenue-input'
                value={formData.revenue}
                onValueChange={actions.setRevenue}
                onValidityChange={validityFor('revenue')}
                invalidDraft={inputErrors.revenue}
                aria-describedby={revenueBasisId}
                placeholder='£0'
                className={INPUT_CLASS}
              />
              {revenueBasis}
            </Field>

            <Field label='Business Expenses' id={ids.expenses} tooltipFieldName='directorExpenses'>
              <CurrencyInput
                key='expenses'
                id={ids.expenses}
                data-testid='director-expenses-input'
                value={formData.expenses}
                onValueChange={actions.setExpenses}
                onValidityChange={validityFor('expenses')}
                invalidDraft={inputErrors.expenses}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>
          </>
        )}

        <Field label='Income Tax Region' id={ids.region} tooltipFieldName='region'>
          <Select value={selectedRegion} onValueChange={(v) => actions.setRegion(v as Region)}>
            <SelectTrigger
              id={ids.region}
              data-testid='director-region-select'
              className='border-border/40 bg-card text-foreground'
            >
              <SelectValue placeholder='Select region' />
            </SelectTrigger>
            <SelectContent className='border-border bg-card'>
              <SelectItem value='rUK'>England, Wales, or Northern Ireland</SelectItem>
              <SelectItem value='scotland'>Scotland</SelectItem>
            </SelectContent>
          </Select>
        </Field>

        <AccountingPeriodEndInput id={ids.accountingPeriodEnd} className={INPUT_CLASS} />
      </Section>

      {onCalculate && <ScenarioDraftControls minimumSalary={formData.minimumSalaryRequirement} />}

      {quickStartMode ? (
        <div className='mb-5 rounded-sm border border-primary/20 bg-primary/5 p-4'>
          <button
            type='button'
            onClick={() => setQuickStartMode(false)}
            className='mt-3 rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-xs whitespace-nowrap text-primary transition-colors hover:bg-primary/20'
          >
            Add More Detail
          </button>
          {hasHiddenDetails ? (
            <div className='mt-4 border-t border-primary/20 pt-4'>
              {hasHiddenInputErrors ? (
                <p
                  className='mb-2 text-xs text-destructive'
                  data-testid='director-hidden-input-error'
                >
                  A hidden detailed amount is not valid, so results are paused. Review Details to
                  correct it.
                </p>
              ) : null}
              <p className='text-xs text-primary'>
                Saved detailed inputs are still active while hidden:{' '}
                <span className='font-medium'>
                  {hiddenDetailSummary}
                  {hiddenDetailLabels.length > 3 ? ` +${hiddenDetailLabels.length - 3} more` : ''}
                </span>
                .
              </p>
              <div className='mt-3 grid grid-cols-2 gap-2'>
                <button
                  type='button'
                  onClick={handleReviewHiddenDetails}
                  className='rounded-md border border-primary/40 bg-primary/10 px-3 py-2 text-xs text-primary transition-colors hover:bg-primary/20'
                >
                  Review Details
                </button>
                <button
                  type='button'
                  onClick={handleClearHiddenDetails}
                  className='rounded-md border border-border/60 bg-background px-3 py-2 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:text-primary'
                >
                  Clear Details
                </button>
              </div>
            </div>
          ) : null}
        </div>
      ) : null}

      {!quickStartMode ? (
        <>
          {/* Section: Already Taken */}
          <Section title='Already Taken This Year'>
            <Field label='YTD Salary' id={ids.ytdSalary} tooltipFieldName='directorYtdSalary'>
              <CurrencyInput
                key='ytdSalary'
                id={ids.ytdSalary}
                value={formData.ytdSalary}
                onValueChange={(value) => actions.setYtdSalary(value ?? 0)}
                onValidityChange={validityFor('ytdSalary')}
                invalidDraft={inputErrors.ytdSalary}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>

            <Field
              label='YTD Dividends'
              id={ids.ytdDividends}
              tooltipFieldName='directorYtdDividends'
            >
              <CurrencyInput
                key='ytdDividends'
                id={ids.ytdDividends}
                value={formData.ytdDividends}
                onValueChange={(value) => actions.setYtdDividends(value ?? 0)}
                onValidityChange={validityFor('ytdDividends')}
                invalidDraft={inputErrors.ytdDividends}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>

            <Field
              label='Other Drawings'
              id={ids.ytdDrawings}
              tooltipFieldName='directorYtdDrawings'
            >
              <CurrencyInput
                key='ytdDrawings'
                id={ids.ytdDrawings}
                value={formData.ytdDrawings}
                onValueChange={(value) => actions.setYtdDrawings(value ?? 0)}
                onValidityChange={validityFor('ytdDrawings')}
                invalidDraft={inputErrors.ytdDrawings}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>
          </Section>

          {/* Section: Your Situation */}
          <Section title='Your Situation'>
            <Field
              label='Other Personal Income'
              id={ids.otherIncome}
              tooltipFieldName='directorOtherIncome'
            >
              <CurrencyInput
                key='otherIncome'
                id={ids.otherIncome}
                value={formData.otherIncome}
                onValueChange={(value) => actions.setOtherIncome(value ?? 0)}
                onValidityChange={validityFor('otherIncome')}
                invalidDraft={inputErrors.otherIncome}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>

            {/* Other PAYE Employment */}
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-2'>
                <Label htmlFor={ids.otherPaye} className='text-sm text-muted-foreground'>
                  Other PAYE employment?
                </Label>
                <LabelTooltip fieldName='directorOtherPAYE' />
              </div>
              <Switch
                id={ids.otherPaye}
                checked={formData.hasOtherPAYEEmployment}
                onCheckedChange={actions.setHasOtherPAYEEmployment}
                className='data-[state=checked]:bg-primary'
              />
            </div>
          </Section>

          {/* Section: Advanced (collapsible) */}
          <div className='mt-4'>
            <button
              type='button'
              onClick={() => setAdvancedOpen(!advancedOpen)}
              aria-expanded={advancedOpen}
              aria-controls={ids.advancedPanel}
              className='flex w-full items-center justify-between rounded-sm border border-border/40 bg-card px-4 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-border/40 hover:bg-accent/30'
            >
              <span className='font-medium'>Advanced Options</span>
              {advancedOpen ? <ChevronUp className='size-4' /> : <ChevronDown className='size-4' />}
            </button>

            {advancedOpen && (
              <div
                id={ids.advancedPanel}
                className='mt-3 space-y-4 rounded-sm border border-border/40 bg-background p-4'
              >
                {/* Employment Allowance */}
                <div className='flex items-center justify-between'>
                  <div className='flex items-center gap-2'>
                    <Label
                      htmlFor={ids.employmentAllowance}
                      className='text-sm text-muted-foreground'
                    >
                      Employment Allowance
                    </Label>
                    <LabelTooltip fieldName='directorEmploymentAllowance' />
                  </div>
                  <Switch
                    id={ids.employmentAllowance}
                    checked={formData.hasEmploymentAllowance}
                    onCheckedChange={actions.setHasEmploymentAllowance}
                    className='data-[state=checked]:bg-primary'
                  />
                </div>

                {/* Student Loans */}
                <fieldset className='space-y-2'>
                  <legend className='flex items-center gap-2 text-sm text-muted-foreground'>
                    Student Loans
                    <LabelTooltip fieldName='directorStudentLoans' />
                  </legend>
                  <div className='grid grid-cols-2 gap-2'>
                    {getAvailableDirectorStudentLoanPlans(CURRENT_TAX_YEAR).map((plan) => {
                      const checkboxId = `${baseId}-loan-${plan}`;
                      return (
                        <div key={plan} className='flex items-center gap-2'>
                          <Checkbox
                            id={checkboxId}
                            checked={formData.studentLoanPlans.includes(plan)}
                            onCheckedChange={() => actions.toggleStudentLoanPlan(plan)}
                            className='border-border data-[state=checked]:bg-primary'
                          />
                          <Label
                            htmlFor={checkboxId}
                            className='cursor-pointer text-xs text-muted-foreground'
                          >
                            {STUDENT_LOAN_PLAN_SHORT_LABELS[plan]}
                          </Label>
                        </div>
                      );
                    })}
                  </div>
                </fieldset>

                {/* Pension Contribution */}
                <Field label='Employer Pension' id={ids.pension} tooltipFieldName='directorPension'>
                  <CurrencyInput
                    key='pensionContribution'
                    id={ids.pension}
                    value={formData.pensionContribution}
                    onValueChange={(value) => actions.setPensionContribution(value ?? 0)}
                    onValidityChange={validityFor('pensionContribution')}
                    invalidDraft={inputErrors.pensionContribution}
                    placeholder='£0'
                    className={INPUT_CLASS}
                  />
                </Field>
                {formData.pensionContribution > 0 && (
                  <div className='flex items-center gap-2'>
                    <Checkbox
                      id={ids.pensionDeducted}
                      checked={formData.isPensionAlreadyDeducted}
                      onCheckedChange={(checked) =>
                        actions.setIsPensionAlreadyDeducted(checked === true)
                      }
                      className='border-border data-[state=checked]:bg-primary'
                    />
                    <Label
                      htmlFor={ids.pensionDeducted}
                      className='cursor-pointer text-sm text-muted-foreground'
                    >
                      Already included in business expenses
                    </Label>
                    <LabelTooltip fieldName='directorPensionDeducted' />
                  </div>
                )}

                {/* Company Car BIK */}
                <Field
                  label='Company Car BIK'
                  id={ids.carBik}
                  tooltipFieldName='directorCompanyCar'
                >
                  <CurrencyInput
                    key='companyCarBIK'
                    id={ids.carBik}
                    value={formData.companyCarBIK}
                    onValueChange={(value) => actions.setCompanyCarBIK(value ?? 0)}
                    onValidityChange={validityFor('companyCarBIK')}
                    invalidDraft={inputErrors.companyCarBIK}
                    placeholder='£0'
                    className={INPUT_CLASS}
                  />
                </Field>

                <Field
                  label='Associated Companies'
                  tooltipFieldName='directorAssociatedCompanies'
                  id={ids.associatedCompanies}
                >
                  <Input
                    id={ids.associatedCompanies}
                    type='number'
                    min={1}
                    max={50}
                    value={String(formData.associatedCompaniesCount)}
                    onChange={(e) => actions.setAssociatedCompaniesCount(Number(e.target.value))}
                    placeholder='1'
                    className={INPUT_CLASS}
                  />
                </Field>

                {/* Losses Brought Forward */}
                <Field
                  label='Losses Brought Forward'
                  id={ids.losses}
                  tooltipFieldName='directorLosses'
                >
                  <CurrencyInput
                    key='lossesBroughtForward'
                    id={ids.losses}
                    value={formData.lossesBroughtForward}
                    onValueChange={(value) => actions.setLossesBroughtForward(value ?? 0)}
                    onValidityChange={validityFor('lossesBroughtForward')}
                    invalidDraft={inputErrors.lossesBroughtForward}
                    placeholder='£0'
                    className={INPUT_CLASS}
                  />
                </Field>

                {/* Minimum Salary Requirement */}
                <Field
                  label='Minimum Salary'
                  id={ids.minSalary}
                  tooltipFieldName='directorMinimumSalary'
                >
                  <CurrencyInput
                    key='minimumSalaryRequirement'
                    id={ids.minSalary}
                    value={formData.minimumSalaryRequirement}
                    onValueChange={(value) =>
                      actions.setMinimumSalaryRequirement(value === 0 ? undefined : value)
                    }
                    onValidityChange={validityFor('minimumSalaryRequirement')}
                    invalidDraft={inputErrors.minimumSalaryRequirement}
                    placeholder='£0'
                    className={INPUT_CLASS}
                  />
                </Field>
              </div>
            )}
          </div>

          {/* Section: Compare My Setup */}
          <Section title='Compare My Setup'>
            <Field
              label='Your Current Salary'
              id={ids.yourSalary}
              tooltipFieldName='directorYourSalary'
            >
              <CurrencyInput
                key={yourSetupRevision}
                id={ids.yourSalary}
                value={yourSetupInput.yourSetupSalary}
                onValueChange={(amount) => actions.setYourSetupDraft('yourSetupSalary', amount)}
                onValidityChange={validityFor('yourSetupSalary')}
                invalidDraft={inputErrors.yourSetupSalary}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>
            <Field
              label='Your Current Dividends'
              id={ids.yourDividends}
              tooltipFieldName='directorYourDividends'
            >
              <CurrencyInput
                key={yourSetupRevision}
                id={ids.yourDividends}
                value={yourSetupInput.yourSetupDividends}
                onValueChange={(amount) => actions.setYourSetupDraft('yourSetupDividends', amount)}
                onValidityChange={validityFor('yourSetupDividends')}
                invalidDraft={inputErrors.yourSetupDividends}
                placeholder='£0'
                className={INPUT_CLASS}
              />
            </Field>
            <div className='space-y-2 pt-1'>
              <div className='grid grid-cols-3 gap-2'>
                <button
                  type='button'
                  onClick={actions.applyYourSetupDraft}
                  disabled={!canApplyYourSetup}
                  className={cn(
                    'rounded-md px-3 py-2 text-xs transition-colors',
                    canApplyYourSetup
                      ? 'bg-primary/20 font-medium text-primary hover:bg-primary/30'
                      : 'cursor-not-allowed bg-card text-muted-foreground',
                  )}
                >
                  Apply
                </button>
                <button
                  type='button'
                  onClick={actions.discardYourSetupDraft}
                  disabled={!hasYourSetupDraftChanges}
                  className={cn(
                    'rounded-md border border-border/40 px-3 py-2 text-xs transition-colors',
                    hasYourSetupDraftChanges
                      ? 'text-foreground/90 hover:border-border/70 hover:bg-card'
                      : 'cursor-not-allowed text-muted-foreground',
                  )}
                >
                  Reset Draft
                </button>
                <button
                  type='button'
                  onClick={actions.clearYourSetup}
                  disabled={!canClearYourSetup}
                  className={cn(
                    'rounded-md border border-border/40 px-3 py-2 text-xs transition-colors',
                    canClearYourSetup
                      ? 'text-foreground/90 hover:border-border/70 hover:bg-card'
                      : 'cursor-not-allowed text-muted-foreground',
                  )}
                >
                  Clear
                </button>
              </div>
              <p className='text-xs text-muted-foreground/80'>
                Applied to draft:{' '}
                <span className='text-muted-foreground'>
                  Salary {formatCurrencyInputValue(formData.yourSetupSalary) || 'Not set'} /
                  Dividends {formatCurrencyInputValue(formData.yourSetupDividends) || 'Not set'}
                </span>
              </p>
            </div>
          </Section>
        </>
      ) : null}
      {/* Spacer */}
      <div className='flex-1' />

      {onCalculate && (
        <div className='sticky bottom-0 z-10 space-y-2 border-t border-border bg-background py-3'>
          {(fieldCount > 0 || calculationMessage) && (
            <div
              id={calculationErrorId}
              role='alert'
              tabIndex={fieldCount > 0 ? -1 : undefined}
              className='space-y-1 text-sm text-destructive'
            >
              {fieldCount > 0 && (
                <p>
                  Check {fieldCount} {fieldCount === 1 ? 'field' : 'fields'} before calculating.
                </p>
              )}
              {calculationMessage && (
                <p>
                  {calculationMessage === 'Calculation failed'
                    ? 'Unable to calculate director pay. Your numbers are still entered. Select Calculate to try again.'
                    : calculationMessage}
                </p>
              )}
            </div>
          )}
          {fieldCount > 0 && (
            <ul className='flex max-h-24 flex-wrap gap-x-3 gap-y-1 overflow-y-auto p-1 text-sm text-destructive'>
              {fieldsToReview.map((field) => {
                const [id, label] = validationFieldControls[field];
                return (
                  <li key={field}>
                    <button
                      type='button'
                      className='rounded-sm text-left underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2'
                      onClick={() => focusValidationField(field, id)}
                    >
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
          <Button
            type='button'
            onClick={handleCalculate}
            disabled={isCalculating}
            aria-describedby={fieldCount > 0 || calculationMessage ? calculationErrorId : undefined}
            className='w-full'
          >
            Calculate
          </Button>
        </div>
      )}

      {/* Reset Button */}
      <div className='mt-6'>
        <button
          type='button'
          onClick={handleReset}
          className='flex w-full items-center gap-3 rounded-sm border border-border/40 bg-card px-3 py-2 text-left text-sm text-muted-foreground transition-colors hover:border-border/40 hover:bg-accent/30 hover:text-foreground'
        >
          <RotateCcw className='size-4 text-primary' />
          <span className='flex-1'>Reset</span>
        </button>
      </div>
    </aside>
  );
}

function ScenarioDraftControls({ minimumSalary }: { minimumSalary?: number }) {
  const strategyId = useId();
  const objectiveId = useId();
  const { setSelectedStrategy, setObjective } = useDirectorGuideActions();
  const selected = useDirectorGuideStore((state) => state.selectedStrategy);
  const objective = useDirectorGuideStore((state) => state.objective);
  const customSalary = useSliderSalary() !== null;
  const hasMinimumSalary = roundToPence(minimumSalary ?? 0) > 0;

  return (
    <Section title='Scenario draft'>
      <Field label='Strategy' id={strategyId}>
        <Select
          value={customSalary ? 'custom' : (selected ?? 'recommended')}
          onValueChange={(value) => {
            trackStrategySelected();
            setSelectedStrategy(value === 'recommended' ? null : (value as DirectorStrategyKey));
          }}
        >
          <SelectTrigger id={strategyId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='recommended'>Recommended strategy</SelectItem>
            <SelectItem value='allSalary'>All Salary</SelectItem>
            <SelectItem value='optimalMix'>Baseline Mix</SelectItem>
            <SelectItem value='allDividends' disabled={hasMinimumSalary}>
              All Dividends
            </SelectItem>
            {customSalary && (
              <SelectItem value='custom' disabled>
                Custom salary
              </SelectItem>
            )}
          </SelectContent>
        </Select>
        {hasMinimumSalary && (
          <p className='text-xs text-muted-foreground'>
            All Dividends is comparison only with a minimum salary.
          </p>
        )}
      </Field>
      <Field label='Comparison objective' id={objectiveId}>
        <Select
          value={objective}
          onValueChange={(value) =>
            setObjective(value === 'minimizeNI' ? 'minimizeNI' : 'maximizeTakeHome')
          }
        >
          <SelectTrigger id={objectiveId}>
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value='maximizeTakeHome'>Maximize take-home</SelectItem>
            <SelectItem value='minimizeNI'>Minimize NI</SelectItem>
          </SelectContent>
        </Select>
      </Field>
      <SalarySlider />
    </Section>
  );
}

/* Helper Components */

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className='mb-6 rounded-sm border border-border/50 bg-card p-4'>
      <h3 className={SECTION_HEADING_CLASS}>{title}</h3>
      <div className='space-y-4'>{children}</div>
    </section>
  );
}

function Field({
  label,
  id,
  tooltipFieldName,
  children,
}: {
  label: string;
  id?: string;
  tooltipFieldName?: string;
  children: React.ReactNode;
}) {
  return (
    <div className='space-y-2'>
      <div className='flex items-center gap-2'>
        <Label htmlFor={id} className='text-sm leading-none text-muted-foreground'>
          {label}
        </Label>
        {tooltipFieldName && <LabelTooltip fieldName={tooltipFieldName} />}
      </div>
      {children}
    </div>
  );
}

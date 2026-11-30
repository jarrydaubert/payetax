'use client';

import { type Ref, useEffect, useId, useState } from 'react';
import { CurrencyInput, type CurrencyInputInvalidDraft } from '@/components/atoms/CurrencyInput';
import { LabelTooltip } from '@/components/atoms/LabelTooltip';
import { SalarySlider } from '@/components/molecules/DirectorGuide/calculator/SalarySlider';
import { DirectorPeriodLink } from '@/components/molecules/DirectorGuide/DirectorPeriodLink';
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

const DETAIL_CURRENCY_FIELDS = [
  'ytdSalary',
  'ytdDividends',
  'ytdDrawings',
  'otherIncome',

  'pensionContribution',

  'companyCarBIK',

  'lossesBroughtForward',

  'minimumSalaryRequirement',
] as const;

interface InputsPanelProps {
  onReset?: () => void;
  onCalculate?: () => void;
  currentPayRef?: Ref<HTMLDetailsElement>;
  className?: string;
}

const STUDENT_LOAN_PLAN_SHORT_LABELS: Record<StudentLoanPlan, string> = {
  plan1: 'Plan 1',
  plan2: 'Plan 2',
  plan4: 'Plan 4',
  plan5: 'Plan 5',
  postgrad: 'Postgrad',
};

export function InputsPanel({ onReset, onCalculate, currentPayRef, className }: InputsPanelProps) {
  const baseId = useId();

  const [focusTarget, setFocusTarget] = useState<string | null>(null);
  const inputRevision = useDirectorInputRevision();
  const inputErrors = useDirectorInputErrors();
  const yourSetupDraft = useDirectorGuideStore((state) => state.yourSetupDraft);
  const yourSetupRevision = useDirectorGuideStore((state) => state.yourSetupRevision);
  const hasYourSetupDraftChanges = useDirectorGuideStore(hasUnappliedYourSetup);
  const hasScenarioOptions = useDirectorGuideStore(
    (state) =>
      state.selectedStrategy !== null ||
      state.sliderSalary !== null ||
      state.profitWhatIfPercent !== 0 ||
      state.objective !== 'maximizeTakeHome',
  );
  const calculationError = useDirectorError();
  const {
    hasSummaryAttempt,
    fields: validationFields,
    requiresSetupDecision,
  } = useDirectorValidationSummary();
  const isCalculating = useIsCalculating();
  const calculationErrorId = `${baseId}-calculation-error`;
  const revenueBasisId = `${baseId}-revenue-basis`;
  const currentPayHelpId = `${baseId}-current-pay-help`;

  const formData = useDirectorFormSlice((formData) => ({
    mode: formData.mode,
    region: formData.region,
    revenue: formData.revenue,
    includesVat: formData.includesVat,
    accountingPeriodEnd: formData.accountingPeriodEnd,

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
    onCalculate?.();

    const state = useDirectorGuideStore.getState();

    if (state.fieldValidationSummary || state.error) setFocusTarget(calculationErrorId);
  };

  useEffect(() => {
    if (!focusTarget) return;
    const target = document.getElementById(focusTarget);

    for (
      let disclosure = target?.closest('details');
      disclosure;
      disclosure = disclosure.parentElement?.closest('details')
    ) {
      disclosure.open = true;
    }

    target?.focus({ preventScroll: true });
    target?.scrollIntoView?.({ block: focusTarget === calculationErrorId ? 'nearest' : 'center' });
    setFocusTarget(null);
  }, [focusTarget, calculationErrorId]);

  const invalidDetailField = DETAIL_CURRENCY_FIELDS.find((field) => inputErrors[field]);
  const invalidOptionalField =
    invalidDetailField ??
    (['yourSetupSalary', 'yourSetupDividends'] as const).find((field) => inputErrors[field]);

  const hiddenDetailLabels = [
    formData.ytdSalary > 0 || inputErrors.ytdSalary ? 'salary already paid' : null,
    formData.ytdDividends > 0 || inputErrors.ytdDividends ? 'dividends already paid' : null,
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
  ].filter((label): label is string => Boolean(label));

  const settingLabels = [
    ...(formData.accountingPeriodEnd ? ['reminder date'] : []),
    ...(hasScenarioOptions ? ['scenario options'] : []),
    ...hiddenDetailLabels,
  ];
  const settingSummary = settingLabels.slice(0, 3).join(', ');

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
    ytdSalary: [ids.ytdSalary, 'Salary already paid this tax year'],
    ytdDividends: [ids.ytdDividends, 'Dividends already paid this tax year'],
    ytdDrawings: [ids.ytdDrawings, 'Other Drawings'],
    otherIncome: [ids.otherIncome, 'Other Personal Income'],
    pensionContribution: [ids.pension, 'Employer Pension'],
    companyCarBIK: [ids.carBik, 'Company Car BIK'],
    lossesBroughtForward: [ids.losses, 'Losses Brought Forward'],
    minimumSalaryRequirement: [ids.minSalary, 'Minimum Salary'],
    yourSetupSalary: [ids.yourSalary, 'Expected full-year salary from this company'],
    yourSetupDividends: [ids.yourDividends, 'Expected full-year dividends from this company'],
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

  const modeOptionClass =
    'min-h-12 rounded-sm px-3 py-2 text-left text-sm leading-tight transition-colors focus-visible:outline-2 focus-visible:outline-ring';

  return (
    // Keyed so a store reset remounts every field and discards any unparsed text.

    <div key={inputRevision} className={cn('space-y-3 sm:space-y-4', className)}>
      <fieldset className='grid grid-cols-2 gap-1 rounded-sm border border-border bg-background p-1'>
        <legend className='sr-only'>Input mode</legend>
        <button
          type='button'
          onClick={() => actions.setMode('annual')}
          className={cn(
            modeOptionClass,
            !isMonthlyMode ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-muted',
          )}
          aria-describedby={`${baseId}-annual-purpose`}
          aria-pressed={!isMonthlyMode}
        >
          <span className='block font-semibold'>Annual</span>
          <span className='mt-1 block text-xs' id={`${baseId}-annual-purpose`} aria-hidden='true'>
            Compare salary and dividends
          </span>
        </button>
        <button
          type='button'
          onClick={() => actions.setMode('monthly')}
          className={cn(
            modeOptionClass,
            isMonthlyMode ? 'bg-accent text-accent-foreground' : 'text-foreground hover:bg-muted',
          )}
          aria-describedby={`${baseId}-monthly-purpose`}
          aria-pressed={isMonthlyMode}
        >
          <span className='block font-semibold'>Monthly</span>
          <span className='mt-1 block text-xs' id={`${baseId}-monthly-purpose`} aria-hidden='true'>
            Plan this month’s cash draw
          </span>
        </button>
      </fieldset>

      <div className='space-y-3'>
        <p className='max-w-prose text-xs leading-relaxed text-muted-foreground sm:text-sm'>
          {isMonthlyMode
            ? DIRECTOR_MONTHLY_COMPANY_BASIS
            : 'Use sales and business costs for the same full 12-month Corporation Tax accounting period.'}{' '}
          {DIRECTOR_CURRENT_PERSONAL_TAX_BASIS} <DirectorPeriodLink />
        </p>
        <div
          className={cn(
            'grid items-start gap-x-4 gap-y-2 sm:grid-cols-2 sm:gap-y-3 lg:grid-cols-3',
            !isMonthlyMode && 'min-[390px]:grid-cols-2',
          )}
        >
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
                  payments already made, costs covered by your buffer, and Corporation Tax or
                  employer NI covered by the estimate.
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

              <Field
                label='Business Expenses'
                id={ids.expenses}
                tooltipFieldName='directorExpenses'
              >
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

          <Field
            label='Income Tax Region'
            id={ids.region}
            tooltipFieldName='region'
            className={isMonthlyMode ? undefined : 'min-[390px]:col-span-2 lg:col-span-1'}
          >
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
        </div>
      </div>

      <details className='border-y border-border'>
        <summary className='min-h-11 cursor-pointer py-2.5 text-sm font-medium text-primary'>
          Adjust figures and options
          {settingLabels.length > 0 && (
            <span className='ml-2 text-xs font-normal text-muted-foreground'>
              In use: {settingSummary}
              {settingLabels.length > 3 ? ` +${settingLabels.length - 3} more` : ''}
            </span>
          )}
        </summary>
        <div className='pb-3'>
          <Disclosure title='Amounts already taken'>
            <Field
              label='Salary already paid this tax year'
              id={ids.ytdSalary}
              tooltipFieldName='directorYtdSalary'
            >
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
              label='Dividends already paid this tax year'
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
          </Disclosure>
          <Disclosure title='Income and payroll'>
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
          </Disclosure>
          <Disclosure title='Company adjustments'>
            <div className='flex items-center justify-between'>
              <div className='flex items-center gap-2'>
                <Label htmlFor={ids.employmentAllowance} className='text-sm text-muted-foreground'>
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
            <Field label='Company Car BIK' id={ids.carBik} tooltipFieldName='directorCompanyCar'>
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
            <Field label='Losses Brought Forward' id={ids.losses} tooltipFieldName='directorLosses'>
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
          </Disclosure>
          <Disclosure title='Scenario options'>
            {onCalculate && (
              <ScenarioDraftControls minimumSalary={formData.minimumSalaryRequirement} />
            )}
          </Disclosure>
          <Disclosure title='Add standard reminders'>
            <AccountingPeriodEndInput id={ids.accountingPeriodEnd} className={INPUT_CLASS} />
          </Disclosure>
          {(hiddenDetailLabels.length > 0 || invalidDetailField) && (
            <Button variant='ghost' size='sm' type='button' onClick={handleClearHiddenDetails}>
              Clear Details
            </Button>
          )}
        </div>
      </details>
      {invalidOptionalField && !hasSummaryAttempt && (
        <div
          className='flex flex-wrap items-center gap-x-3 text-sm text-destructive'
          data-testid='director-hidden-input-error'
        >
          <span>A detailed amount is invalid.</span>
          <button
            type='button'
            className='min-h-9 underline underline-offset-4'
            onClick={() => setFocusTarget(validationFieldControls[invalidOptionalField][0])}
          >
            Review invalid amount
          </button>
        </div>
      )}

      <details ref={currentPayRef} className='rounded-sm border border-border bg-card px-3 sm:px-4'>
        <summary className='min-h-11 cursor-pointer py-2.5 text-sm font-semibold text-primary'>
          Compare my current pay
          {canClearYourSetup && (
            <span className='ml-2 text-xs font-normal text-muted-foreground'>
              {hasYourSetupDraftChanges ? 'Unapplied changes' : 'Figures entered'}
            </span>
          )}
        </summary>
        <div className='space-y-3 pb-3'>
          <p id={currentPayHelpId} className='max-w-prose text-sm text-muted-foreground'>
            Include any amounts already paid in the full-year totals. For example, if £20,000 has
            been paid and you expect £40,000 in total, enter £40,000 here. One blank amount is
            treated as £0. Leave both blank to omit the comparison.
          </p>
          <div className='grid gap-3 sm:grid-cols-2'>
            <Field
              label='Expected full-year salary from this company'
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
                placeholder='Optional'
                aria-describedby={currentPayHelpId}
                className={INPUT_CLASS}
              />
            </Field>
            <Field
              label='Expected full-year dividends from this company'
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
                placeholder='Optional'
                aria-describedby={currentPayHelpId}
                className={INPUT_CLASS}
              />
            </Field>
          </div>
          <div className='space-y-2 pt-1'>
            <div className='flex flex-wrap gap-2'>
              <button
                type='button'
                onClick={actions.applyYourSetupDraft}
                disabled={!canApplyYourSetup}
                className={cn(
                  'min-h-11 rounded-md px-3 py-2 text-sm transition-colors',
                  canApplyYourSetup
                    ? 'bg-primary/20 font-medium text-primary hover:bg-primary/30'
                    : 'cursor-not-allowed bg-card text-muted-foreground',
                )}
              >
                Apply to comparison
              </button>
              <button
                type='button'
                onClick={actions.discardYourSetupDraft}
                disabled={!hasYourSetupDraftChanges}
                className={cn(
                  'min-h-11 rounded-md border border-border px-3 py-2 text-sm transition-colors',
                  hasYourSetupDraftChanges
                    ? 'text-foreground/90 hover:border-border/70 hover:bg-card'
                    : 'cursor-not-allowed text-muted-foreground',
                )}
              >
                Discard changes
              </button>
              <button
                type='button'
                onClick={actions.clearYourSetup}
                disabled={!canClearYourSetup}
                className={cn(
                  'min-h-11 rounded-md border border-border px-3 py-2 text-sm transition-colors',
                  canClearYourSetup
                    ? 'text-foreground/90 hover:border-border/70 hover:bg-card'
                    : 'cursor-not-allowed text-muted-foreground',
                )}
              >
                Clear comparison
              </button>
            </div>
            <p className='text-xs text-muted-foreground'>
              Applied to draft:{' '}
              <span className='text-muted-foreground'>
                Salary {formatCurrencyInputValue(formData.yourSetupSalary) || 'Not set'} / Dividends{' '}
                {formatCurrencyInputValue(formData.yourSetupDividends) || 'Not set'}
              </span>
            </p>
          </div>
          <p className='text-sm text-muted-foreground'>
            Apply your changes, then select Calculate to update the results.
          </p>
        </div>
      </details>

      {onCalculate && (
        <div className='space-y-2'>
          {(fieldCount > 0 || calculationMessage) && (
            <div
              id={calculationErrorId}
              data-testid='director-calculation-error'
              tabIndex={-1}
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
          {calculationMessage === UNAPPLIED_SETUP_ERROR && (
            <button
              type='button'
              className='min-h-9 text-sm text-primary underline underline-offset-4'
              onClick={() => setFocusTarget(ids.yourSalary)}
            >
              Review current pay
            </button>
          )}
          {fieldCount > 0 && (
            <ul className='flex flex-wrap gap-x-3 gap-y-1 p-1 text-sm text-destructive'>
              {fieldsToReview.map((field) => {
                const [id, label] = validationFieldControls[field];
                return (
                  <li key={field}>
                    <button
                      type='button'
                      className='rounded-sm text-left underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2'
                      onClick={() => setFocusTarget(id)}
                    >
                      {label}
                    </button>
                  </li>
                );
              })}
            </ul>
          )}
        </div>
      )}
      <div className='flex flex-wrap items-center gap-3'>
        {onCalculate && (
          <Button
            type='button'
            onClick={handleCalculate}
            disabled={isCalculating}
            aria-describedby={fieldCount > 0 || calculationMessage ? calculationErrorId : undefined}
            size='touch'
            className='min-w-32'
          >
            Calculate
          </Button>
        )}
        <Button type='button' onClick={handleReset} size='touch' variant='ghost'>
          Reset
        </Button>
      </div>
    </div>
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
    <div className='space-y-3 sm:col-span-2'>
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
    </div>
  );
}

/* Helper Components */

function Disclosure({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <details className='border-t border-border/70'>
      <summary className='min-h-11 cursor-pointer py-2.5 text-sm font-medium text-primary'>
        {title}
      </summary>
      <div className='grid items-start gap-4 pb-4 sm:grid-cols-2'>{children}</div>
    </details>
  );
}

function Field({
  label,
  id,
  tooltipFieldName,
  className,
  children,
}: {
  label: string;
  id?: string;
  tooltipFieldName?: string;
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <div className={cn('min-w-0 space-y-1 sm:space-y-2', className)}>
      <div className='flex items-center gap-1 sm:gap-2'>
        <Label htmlFor={id} className='text-sm leading-snug font-medium text-foreground'>
          {label}
        </Label>
        {tooltipFieldName && <LabelTooltip fieldName={tooltipFieldName} />}
      </div>
      {children}
    </div>
  );
}

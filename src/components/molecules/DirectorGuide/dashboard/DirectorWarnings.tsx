'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useActiveDirectorScenario } from '@/components/molecules/DirectorGuide/calculator/useActiveDirectorScenario';
import { CURRENT_TAX_YEAR, CURRENT_TAX_YEAR_DISPLAY, TAX_RATES } from '@/constants/taxRates';
import { getSection455Rate, roundToPence, type SafeDrawResult } from '@/lib/tax';
import { DIRECTOR_GUIDE_BUSINESS_THRESHOLDS } from '@/lib/tax/businessThresholds';
import { cn, formatCurrency } from '@/lib/utils';
import {
  type DirectorFormData,
  useMonthlyModeOutput,
  useSubmittedDirectorForm,
} from '@/store/directorGuideStore';

// Tax year configuration - single source
const TAX_YEAR = CURRENT_TAX_YEAR;
const rates = TAX_RATES[TAX_YEAR];

// Validate rates exist at module load (fail fast in dev)
if (!rates) {
  throw new Error(`Tax rates not found for year: ${TAX_YEAR}`);
}

// Extract constants from validated rates
const PA_TAPER_THRESHOLD = rates.personalAllowanceReductionThreshold;
const section455Rate = getSection455Rate(TAX_YEAR);
const section455Percent = section455Rate?.toLocaleString('en-GB', {
  style: 'percent',
  maximumFractionDigits: 2,
});

const {
  vatRegistration: VAT_THRESHOLD,
  hicbcStart: HICBC_START,
  hicbcEnd: HICBC_END,
  pensionTaperWarning: PENSION_TAPER_THRESHOLD,
  pensionAnnualAllowance: PENSION_ANNUAL_ALLOWANCE,
  paymentsOnAccount: PAYMENTS_ON_ACCOUNT_THRESHOLD,
} = DIRECTOR_GUIDE_BUSINESS_THRESHOLDS;

type WarningFormData = Pick<
  DirectorFormData,
  | 'mode'
  | 'region'
  | 'otherIncome'
  | 'ytdSalary'
  | 'ytdDividends'
  | 'ytdDrawings'
  | 'hasEmploymentAllowance'
  | 'studentLoanPlans'
  | 'pensionContribution'
  | 'companyCarBIK'
  | 'associatedCompaniesCount'
  | 'hasOtherPAYEEmployment'
>;

const decisionWarnings = new Set([
  's455',
  'overdrawn',
  'dla',
  'salary-paid',
  'dividends-paid',
  'distributable',
  'pension-limit',
]);

export function DirectorWarnings({
  monthlyDraw,
  placement = 'decision',
  children,
}: {
  monthlyDraw?: SafeDrawResult | null;
  placement?: 'decision' | 'guidance';
  children?: ReactNode;
}) {
  const formData = useSubmittedDirectorForm();
  const { activeScenario, comparison, profitWhatIfPercent } = useActiveDirectorScenario();
  const monthlyModeOutput = useMonthlyModeOutput();
  if (!formData) return null;

  const hasResults = activeScenario !== null;
  const salary = activeScenario?.salary ?? 0;
  const dividends = activeScenario?.dividends ?? 0;
  const isMonthlyMode = formData.mode === 'monthly';
  const modelsDividends =
    Boolean(
      comparison &&
        comparison.grossProfit > 0 &&
        Object.values(comparison.strategies).some((strategy) => (strategy?.dividends ?? 0) > 0),
    ) || dividends > 0;

  const warnings = buildWarnings({
    hasResults,
    salary,
    dividends,
    totalIncome: hasResults ? formData.otherIncome + salary + dividends : 0,
    modelsDividends,
    alreadyTaken: formData.ytdSalary + formData.ytdDividends + formData.ytdDrawings,
    grossExtraction: salary + dividends,
    personalTax: activeScenario
      ? activeScenario.incomeTax + activeScenario.dividendTax + activeScenario.studentLoan
      : 0,
    formData,
    monthlyDraw: monthlyModeOutput ? monthlyDraw : null,
    isMonthlyMode,
  }).filter(
    (warning) =>
      warning.show &&
      (warning.inline ?? decisionWarnings.has(warning.id)) === (placement === 'decision'),
  );

  if (placement === 'decision') {
    if (warnings.length === 0 && !children) return null;

    return (
      <section aria-label='Checks before you act' className='space-y-2'>
        {children}
        {warnings.map((warning) => (
          <div
            key={warning.id}
            className='border-l-2 border-warning bg-warning/10 px-2.5 py-1.5 text-sm'
          >
            <p>
              <strong>
                {warning.isCritical && <span className='sr-only'>Important: </span>}
                {warning.title}.{' '}
              </strong>
              {warning.description}
            </p>
          </div>
        ))}
      </section>
    );
  }

  return (
    <details className='rounded-sm border border-border bg-card px-3 sm:px-4'>
      <summary className='min-h-11 cursor-pointer py-2.5 text-sm font-semibold text-primary'>
        Assumptions and guidance
      </summary>
      <div className='space-y-3 pb-3'>
        {children}
        <ul className='divide-y divide-border'>
          {warnings.map((warning) => (
            <li key={warning.id} className='py-2 text-sm'>
              <h4 className='font-semibold'>{warning.title}</h4>
              <p className='mt-1 text-muted-foreground'>{warning.description}</p>
            </li>
          ))}
        </ul>
        <div className='mt-3 max-w-lg rounded-sm border border-border bg-card p-4'>
          <p className='mb-3 text-xs leading-relaxed text-muted-foreground'>
            These assumptions apply to the submitted results.
          </p>
          <AssumptionRow label='Tax Year' value={CURRENT_TAX_YEAR_DISPLAY} />
          <AssumptionRow
            label='Region'
            value={formData.region === 'scotland' ? 'Scotland' : 'England/Wales/NI'}
          />
          <AssumptionRow
            label='Trading Period'
            value={
              isMonthlyMode
                ? monthlyModeOutput
                  ? `Monthly projection (${monthlyModeOutput.monthsRemaining} month${monthlyModeOutput.monthsRemaining === 1 ? '' : 's'} remaining)`
                  : 'Monthly projection'
                : 'Full Year'
            }
          />
          {profitWhatIfPercent !== 0 && (
            <AssumptionRow
              label='Profit simulation'
              value={`${profitWhatIfPercent > 0 ? '+' : ''}${profitWhatIfPercent}%`}
            />
          )}
          <AssumptionRow
            label='Other Income'
            value={formData.otherIncome > 0 ? `£${formData.otherIncome.toLocaleString()}` : 'None'}
          />
          <AssumptionRow
            label='Employment Allowance'
            value={formData.hasEmploymentAllowance ? 'Claimed' : 'Not claimed'}
          />
          <AssumptionRow
            label='Student Loans'
            value={
              formData.studentLoanPlans.length > 0 ? formData.studentLoanPlans.join(', ') : 'None'
            }
          />
          <AssumptionRow
            label='Associated Companies'
            value={String(formData.associatedCompaniesCount)}
            isLast
          />
        </div>
      </div>
    </details>
  );
}

interface WarningContext {
  hasResults: boolean;
  salary: number;
  dividends: number;
  totalIncome: number;
  modelsDividends: boolean;
  alreadyTaken: number;
  grossExtraction: number;
  personalTax: number;
  formData: WarningFormData;
  monthlyDraw?: SafeDrawResult | null;
  isMonthlyMode: boolean;
}

interface Warning {
  id: string;
  title: string;
  description: ReactNode;
  show: boolean;
  isCritical?: boolean;
  inline?: boolean;
}

function buildWarnings(ctx: WarningContext): Warning[] {
  const {
    hasResults,
    salary,
    dividends,
    totalIncome,
    modelsDividends,
    alreadyTaken,
    grossExtraction,
    personalTax,
    formData,
    monthlyDraw,
    isMonthlyMode,
  } = ctx;

  // Pre-compute conditions
  const isOverdrawn = hasResults && alreadyTaken > grossExtraction;
  const hasDrawings = formData.ytdDrawings > 0;
  const hasDividends = dividends > 0;
  // The personal tax calculation includes the submitted taxable company-car benefit.
  const modelledTaperBasis = roundToPence(totalIncome + formData.companyCarBIK);
  const aboveTaperThreshold = modelledTaperBasis > PA_TAPER_THRESHOLD;
  const paidSalary = roundToPence(formData.ytdSalary);
  const paidDividends = roundToPence(formData.ytdDividends);
  const salaryConflict = hasResults && paidSalary > roundToPence(salary);
  const dividendConflict = hasResults && paidDividends > roundToPence(dividends);

  return [
    {
      id: 's455',
      title: 'Section 455 Tax Warning',
      description: (
        <>
          {section455Percent === undefined
            ? 'Section 455 tax may apply to unpaid director’s loans. Check the rate for the tax year the loan was made.'
            : `For loans made in ${CURRENT_TAX_YEAR_DISPLAY}, your company may owe Section 455 tax at ${section455Percent} on amounts still unpaid nine months after the end of the accounting period.`}{' '}
          <a
            href='https://www.gov.uk/hmrc-internal-manuals/company-taxation-manual/ctm61505'
            className='underline underline-offset-2'
          >
            HMRC’s Section 455 guidance
          </a>
        </>
      ),
      // Only show S455 if overdrawn AND there are drawings (don't duplicate with plain overdrawn)
      show: hasDrawings && isOverdrawn,
      isCritical: true,
    },

    {
      id: 'salary-paid',
      title: 'Check salary already paid',
      description: `Salary already paid (${formatCurrency(paidSalary)}) exceeds this scenario’s full-year salary (${formatCurrency(salary)}). Check the submitted salary against payroll records.`,
      show: salaryConflict,
    },
    {
      id: 'dividends-paid',
      title: 'Check dividends already paid',
      description: `Dividends already paid (${formatCurrency(paidDividends)}) exceed this scenario’s full-year gross dividends (${formatCurrency(dividends)}). Check the submitted dividends against company records.`,
      show: dividendConflict,
    },

    {
      id: 'overdrawn',
      title: 'Check amounts already taken',
      description:
        'Check your records. The amounts already taken exceed this scenario’s full-year salary and dividends.',
      // Show overdrawn only if NOT showing S455 (avoid duplication)
      show: isOverdrawn && !hasDrawings && !salaryConflict && !dividendConflict,
    },

    {
      id: 'dla',
      title: "Possible Director's Loan",
      description:
        "Money taken without payroll may create a Director's Loan balance depending on how it's treated in your accounts.",
      show: hasDrawings && !isOverdrawn, // Don't show if S455 already showing
    },
    {
      id: 'dividend-timing',
      title: 'Dividend Timing Matters',
      description: (
        <>
          Check when the dividend becomes due and payable. For final dividends, use the payment date
          set in the resolution, or the declaration date if none is set. Interim dividends generally
          count when paid, including when credited to an account you can draw on.{' '}
          <a
            href='https://www.gov.uk/hmrc-internal-manuals/company-taxation-manual/ctm15205'
            className='underline underline-offset-2'
          >
            Check HMRC’s dividend timing guidance
          </a>
        </>
      ),
      show: hasDividends,
    },
    {
      id: 'distributable',
      title: 'Before paying dividends',
      description: (
        <>
          Use the relevant accounts to check accumulated realised profits available after realised
          losses.{' '}
          <a
            href='https://www.legislation.gov.uk/ukpga/2006/46/part/23'
            className='underline underline-offset-2'
          >
            Check the Companies Act rules
          </a>
        </>
      ),
      show: modelsDividends,
    },
    {
      id: 'pension-taper',
      title: 'Pension Annual Allowance Taper',
      description: (
        <>
          A reduced allowance depends on your threshold income, adjusted income and pension savings.{' '}
          <a
            href='https://www.gov.uk/guidance/pension-schemes-work-out-your-tapered-annual-allowance'
            className='underline underline-offset-2'
          >
            Check HMRC’s tapered allowance guidance
          </a>
        </>
      ),
      show: totalIncome >= PENSION_TAPER_THRESHOLD,
    },
    {
      id: 'pension-limit',
      title: 'Pension Annual Allowance',
      description: `Contributions over £${(PENSION_ANNUAL_ALLOWANCE / 1000).toFixed(0)}k may incur tax charges. Rules are complex (carry forward, taper for high earners, MPAA).`,
      show: formData.pensionContribution > PENSION_ANNUAL_ALLOWANCE,
    },

    // LOWER priority / informational
    {
      id: 'mid-year-assumption',
      title: 'Mid-Year Projection Assumption',
      description: monthlyDraw?.runwayTargetReachesProjectionEnd
        ? 'Monthly mode projects a flat run-rate through March. Your runway target is at least as long as the period modelled.'
        : 'Monthly mode projects a flat run-rate through March. Real income timing may differ.',
      show: isMonthlyMode,
    },
    {
      id: 'self-assessment',
      title: 'Check Self Assessment',
      description: (
        <>
          Check how to report dividends and whether you need to file a return.{' '}
          <Link
            className='underline underline-offset-2'
            href='/blog/director-tax-deadlines-2025-26#self-assessment'
          >
            Read the Self Assessment guidance
          </Link>
        </>
      ),
      show: hasDividends,
    },
    {
      id: 'payroll',
      title: 'Payroll Administration Required',
      description:
        'Taking a salary means running payroll and submitting RTI to HMRC each payday. Payroll software or an accountant can handle this.',
      show: hasResults && salary > 0,
    },
    {
      id: 'payments-on-account',
      title: 'Payments on Account (Year 2)',
      description:
        'If your Self Assessment tax exceeds £1,000 and less than 80% is collected at source, HMRC may require payments on account in Jan and Jul. Check if this applies to you.',
      show: personalTax > PAYMENTS_ON_ACCOUNT_THRESHOLD,
    },
    {
      id: 'other-income',
      title: 'Other Income Affects Bands',
      description:
        'Your other income uses up tax bands, so dividends may be taxed at higher rates.',
      show: formData.otherIncome > 0,
    },
    {
      id: 'student-loan',
      title: 'Student Loan Estimate',
      description:
        'We estimate how much this company’s salary and dividends add to your annual student loan liability. We treat Other Personal Income as earnings. If it includes rent, interest or other dividends, your repayment may differ. Under Self Assessment, all unearned income counts once its annual total exceeds £2,000. Class 1A company car benefits are excluded. HMRC rounds repayments down to whole pounds and credits repayments already taken through payroll.',
      show: formData.studentLoanPlans.length > 0,
    },
    {
      id: 'bik',
      title: 'Benefit in Kind - Class 1A Included',
      description:
        'Company cost includes estimated Class 1A NI on BIK. Confirm exact treatment with your accountant if benefits change mid-year.',
      show: formData.companyCarBIK > 0,
    },
    {
      id: 'vat-registration',
      title: 'VAT Registration',
      description: (
        <>
          If your business is UK-established, check your taxable turnover excluding VAT. If rolling
          12-month taxable turnover went over {formatCurrency(VAT_THRESHOLD, 0)}, notify HMRC within
          30 days of the end of that month. If you expect taxable turnover in the next 30 days alone
          to go over the threshold, notify HMRC by the end of that period, counted from when the
          expectation arose.{' '}
          <a href='https://www.gov.uk/register-for-vat' className='underline underline-offset-2'>
            Check HMRC’s VAT registration rules
          </a>
        </>
      ),
      show: true,
    },
    {
      id: 'personal-allowance-taper',
      title: 'Personal Allowance Taper',
      description: (
        <>
          {aboveTaperThreshold
            ? 'This scenario’s income basis is over '
            : 'Your Personal Allowance can fall if your adjusted net income goes over '}
          {formatCurrency(PA_TAPER_THRESHOLD, 0)}. Check your actual adjusted net income, including
          other taxable income and any applicable reliefs.{' '}
          <a
            href='https://www.gov.uk/guidance/adjusted-net-income'
            className='underline underline-offset-2'
          >
            Work out your adjusted net income
          </a>
        </>
      ),
      show: hasResults,
      inline: aboveTaperThreshold,
    },
    {
      id: 'child-benefit',
      title: 'High Income Child Benefit Charge',
      description: (
        <>
          If you or your partner receive Child Benefit, check both individual adjusted net incomes.
          The charge may apply to the person with the higher income above{' '}
          {formatCurrency(HICBC_START, 0)} and reaches 100% of the benefit from{' '}
          {formatCurrency(HICBC_END, 0)}.{' '}
          <a
            href='https://www.gov.uk/child-benefit-tax-charge'
            className='underline underline-offset-2'
          >
            Check when the charge applies and how to pay it
          </a>
        </>
      ),
      show: true,
    },
  ];
}

interface AssumptionRowProps {
  label: string;
  value: string;
  isLast?: boolean;
}

function AssumptionRow({ label, value, isLast }: AssumptionRowProps) {
  return (
    <div
      className={cn(
        'flex flex-wrap justify-between gap-x-2 py-1.5 text-xs',
        !isLast && 'border-b border-border/50',
      )}
    >
      <span className='text-muted-foreground'>{label}</span>
      <span className='text-foreground'>{value}</span>
    </div>
  );
}

'use client';

import Link from 'next/link';
import type { ReactNode } from 'react';
import { useActiveDirectorScenario } from '@/components/molecules/DirectorGuide/calculator/useActiveDirectorScenario';
import { CURRENT_TAX_YEAR, CURRENT_TAX_YEAR_DISPLAY, TAX_RATES } from '@/constants/taxRates';
import { getSection455Rate, type SafeDrawResult } from '@/lib/tax';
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

export function DirectorWarnings({ monthlyDraw }: { monthlyDraw?: SafeDrawResult | null }) {
  const formData = useSubmittedDirectorForm();
  const { activeScenario, profitWhatIfPercent } = useActiveDirectorScenario();
  const monthlyModeOutput = useMonthlyModeOutput();
  if (!formData) return null;

  const hasResults = activeScenario !== null;
  const salary = activeScenario?.salary ?? 0;
  const dividends = activeScenario?.dividends ?? 0;
  const isMonthlyMode = formData.mode === 'monthly';

  const warnings = buildWarnings({
    hasResults,
    salary,
    dividends,
    totalIncome: hasResults ? formData.otherIncome + salary + dividends : 0,
    alreadyTaken: formData.ytdSalary + formData.ytdDividends + formData.ytdDrawings,
    grossExtraction: salary + dividends,
    personalTax: activeScenario
      ? activeScenario.incomeTax + activeScenario.dividendTax + activeScenario.studentLoan
      : 0,
    formData,
    monthlyDraw: monthlyModeOutput ? monthlyDraw : null,
    isMonthlyMode,
  }).filter((warning) => warning.show);

  return (
    <section
      className='space-y-4 rounded-sm border border-warning/40 bg-card p-4 sm:p-6'
      aria-label='Check before you decide'
    >
      <h3 className='text-lg font-semibold'>Check before you decide</h3>
      <ul className='divide-y divide-border'>
        {warnings.map((warning) => (
          <li key={warning.id} className='py-3 first:pt-0 last:pb-0'>
            <h4
              className={cn(
                'text-sm font-semibold',
                warning.isCritical ? 'text-destructive' : 'text-foreground',
              )}
            >
              {warning.isCritical && <span className='sr-only'>Critical warning: </span>}
              {warning.title}
            </h4>
            <div className='mt-1 text-sm leading-relaxed text-muted-foreground'>
              {warning.description}
            </div>
          </li>
        ))}
      </ul>
      <details className='border-t border-border pt-3 text-sm'>
        <summary className='cursor-pointer font-medium text-primary'>Assumptions</summary>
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
      </details>
    </section>
  );
}

interface WarningContext {
  hasResults: boolean;
  salary: number;
  dividends: number;
  totalIncome: number;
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
}

function buildWarnings(ctx: WarningContext): Warning[] {
  const {
    hasResults,
    salary,
    dividends,
    totalIncome,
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

    // HIGH priority warnings
    {
      id: 'overdrawn',
      title: 'Already Taken Too Much',
      description: 'Your drawings may exceed the comparison baseline shown here.',
      // Show overdrawn only if NOT showing S455 (avoid duplication)
      show: isOverdrawn && !hasDrawings,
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
      title: 'Verify Distributable Profits',
      description: (
        <>
          Before paying dividends, use the relevant accounts to check accumulated realised profits
          available for distribution after realised losses.{' '}
          <a
            href='https://www.legislation.gov.uk/ukpga/2006/46/part/23'
            className='underline underline-offset-2'
          >
            Check the Companies Act rules
          </a>
        </>
      ),
      show: hasDividends,
    },
    {
      id: 'pension-taper',
      title: 'Pension Annual Allowance Taper',
      description: `With adjusted income near or above £${(PENSION_TAPER_THRESHOLD / 1000).toFixed(0)}k, your Annual Allowance may be reduced from £${(PENSION_ANNUAL_ALLOWANCE / 1000).toFixed(0)}k down to £10k minimum. This is called the 'tapered annual allowance'.`,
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
          If your adjusted net income exceeds {formatCurrency(PA_TAPER_THRESHOLD, 0)}, your Personal
          Allowance falls by £1 for every £2 above that amount. The tax impact depends on your
          region and mix of income.{' '}
          <a
            href='https://www.gov.uk/guidance/adjusted-net-income'
            className='underline underline-offset-2'
          >
            Work out your adjusted net income
          </a>
        </>
      ),
      show: hasResults,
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

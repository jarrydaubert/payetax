import type { PayPeriod } from '@/constants/taxRates';
import { parseTaxCode } from '@/lib/tax';
import type { TaxCalculationResults } from '@/lib/types/calculator';

export type ResultsTableRowKind =
  | 'gross'
  | 'employment'
  | 'otherIncome'
  | 'taxFree'
  | 'taxCodeAdjustment'
  | 'taxable'
  | 'incomeTax'
  | 'taxBand'
  | 'studentLoan'
  | 'nationalInsurance'
  | 'pension'
  | 'nonTaxableAllowance'
  | 'netPay'
  | 'employerNI'
  | 'yearChange';

export interface ResultsTableRowViewModel {
  id: string;
  kind: ResultsTableRowKind;
  category: string;
  annual: number;
  valuesByPeriod?: Partial<Record<PayPeriod, number>>;
  percentage: string;
  isHighlight?: boolean;
  isSubRow?: boolean;
}

interface BuildResultsTableRowsInput {
  results: TaxCalculationResults;
  allowancesDeductions?: number;
  studentLoans?: string[];
  previousYearResults?: TaxCalculationResults | null;
  previousYearLabel: string;
  taxCode?: string;
}

export const PERIOD_LABEL_TO_PAY_PERIOD: Record<string, PayPeriod> = {
  Yearly: 'annually',
  Monthly: 'monthly',
  '4-Weekly': 'fourWeekly',
  Fortnightly: 'fortnightly',
  Weekly: 'weekly',
  Daily: 'daily',
  Hourly: 'hourly',
};

function calculatePercentage(amount: number, total: number): string {
  if (total === 0) return '0.0%';
  const percentage = Math.abs((amount / total) * 100);
  const rounded = Number(Math.min(percentage, 999.9).toFixed(1));
  return rounded === 100 ? '100%' : `${rounded.toFixed(1)}%`;
}

function getGrossAnnual(results: TaxCalculationResults): number {
  return (
    results.calculationBasis?.pay.totalGrossIncome.annual ??
    results.incomeBreakdown?.total ??
    results.grossSalary.annually
  );
}

function periodDiff(
  current: Record<PayPeriod, number>,
  previous: Record<PayPeriod, number>,
): Record<PayPeriod, number> {
  return {
    annually: current.annually - previous.annually,
    monthly: current.monthly - previous.monthly,
    fourWeekly: current.fourWeekly - previous.fourWeekly,
    fortnightly: current.fortnightly - previous.fortnightly,
    weekly: current.weekly - previous.weekly,
    daily: current.daily - previous.daily,
    hourly: current.hourly - previous.hourly,
  };
}

export function buildResultsTableRows({
  results,
  allowancesDeductions = 0,
  studentLoans = [],
  previousYearResults = null,
  previousYearLabel,
  taxCode = '',
}: BuildResultsTableRowsInput): ResultsTableRowViewModel[] {
  const grossAnnual = getGrossAnnual(results);
  const loanCount = results.studentLoanDeductions
    ? Object.keys(results.studentLoanDeductions).length
    : studentLoans.length;
  const nonTaxableAllowances = results.nonTaxableAllowances?.annually ?? allowancesDeductions;
  const yearChange = previousYearResults
    ? results.netPay.annually - previousYearResults.netPay.annually
    : 0;
  const parsedTaxCode = parseTaxCode(taxCode, 0);
  const isKCode = results.taxCodeBasis
    ? results.taxCodeBasis.periodAdjustment === 'additional-pay'
    : parsedTaxCode.isValid && parsedTaxCode.isKCode;
  const primaryJobPaye = results.taxCodeBasis?.payeScope === 'primary-employment';
  const taxFreeLabel =
    results.taxCodeBasis?.kind === 'supplied-code'
      ? 'Code Tax-Free Amount'
      : results.taxCodeBasis
        ? 'Estimated Tax-Free Amount'
        : 'Tax-Free Allowance';
  const taxCodeAmount = isKCode ? Math.abs(results.taxFreeAmount) : results.taxFreeAmount;
  const taxCodePeriodValues = isKCode
    ? Object.fromEntries(
        Object.entries(results.taxFreeAmountByPeriod ?? {}).map(([period, amount]) => [
          period,
          Math.abs(amount),
        ]),
      )
    : results.taxFreeAmountByPeriod;

  const rows: ResultsTableRowViewModel[] = [
    {
      id: 'gross-pay',
      kind: 'gross',
      category: 'Gross Pay',
      annual: grossAnnual,
      valuesByPeriod: results.incomeBreakdown ? undefined : results.grossSalary,
      percentage: '100%',
    },
  ];

  if (results.incomeBreakdown) {
    rows.push({
      id: 'employment-income',
      kind: 'employment',
      category: 'Employment Income',
      annual: results.incomeBreakdown.employment,
      percentage: calculatePercentage(results.incomeBreakdown.employment, grossAnnual),
      isSubRow: true,
    });

    if (results.incomeBreakdown.nonEmployment > 0) {
      rows.push({
        id: 'other-income',
        kind: 'otherIncome',
        category: 'Other Income (No NI)',
        annual: results.incomeBreakdown.nonEmployment,
        percentage: calculatePercentage(results.incomeBreakdown.nonEmployment, grossAnnual),
        isSubRow: true,
      });
    }
  }

  rows.push(
    {
      id: isKCode ? 'tax-code-adjustment' : 'tax-free-allowance',
      kind: isKCode ? 'taxCodeAdjustment' : 'taxFree',
      category: isKCode ? 'Added to Taxable Pay' : taxFreeLabel,
      annual: taxCodeAmount,
      valuesByPeriod: taxCodePeriodValues,
      percentage: calculatePercentage(taxCodeAmount, grossAnnual),
    },
    {
      id: 'total-taxable',
      kind: 'taxable',
      category: primaryJobPaye ? 'Primary Job Taxable Pay' : 'Total Taxable',
      annual: results.taxableIncome,
      percentage: calculatePercentage(results.taxableIncome, grossAnnual),
    },
    {
      id: 'income-tax',
      kind: 'incomeTax',
      category: primaryJobPaye ? 'Primary Job PAYE' : 'Total Tax Due',
      annual: results.incomeTax.annually,
      valuesByPeriod: results.incomeTax,
      percentage: calculatePercentage(results.incomeTax.annually, grossAnnual),
    },
  );

  rows.push(
    ...results.taxBands.map((band, index) => ({
      id: `tax-band-${band.rate}-${index}`,
      kind: 'taxBand' as const,
      category: `${band.rate}% Rate`,
      annual: band.amount,
      percentage: calculatePercentage(band.amount, grossAnnual),
      isSubRow: true,
    })),
  );

  if (loanCount > 0) {
    rows.push({
      id: 'student-loan',
      kind: 'studentLoan',
      category: `Student Loan${loanCount > 1 ? 's' : ''}`,
      annual: results.studentLoan.annually,
      valuesByPeriod: results.studentLoan,
      percentage: calculatePercentage(results.studentLoan.annually, grossAnnual),
    });
  }

  rows.push(
    {
      id: 'national-insurance',
      kind: 'nationalInsurance',
      category: 'National Insurance',
      annual: results.nationalInsurance.annually,
      valuesByPeriod: results.nationalInsurance,
      percentage: calculatePercentage(results.nationalInsurance.annually, grossAnnual),
    },
    {
      id: 'pension',
      kind: 'pension',
      category: 'Pension',
      annual: results.pensionContribution.annually,
      valuesByPeriod: results.pensionContribution,
      percentage: calculatePercentage(results.pensionContribution.annually, grossAnnual),
    },
    {
      id: 'non-taxable-allowances',
      kind: 'nonTaxableAllowance',
      category: 'Non-taxable allowance(s)',
      annual: nonTaxableAllowances,
      valuesByPeriod: results.nonTaxableAllowances,
      percentage: calculatePercentage(nonTaxableAllowances, grossAnnual),
    },
    {
      id: 'net-pay',
      kind: 'netPay',
      category: 'Net Pay',
      annual: results.netPay.annually,
      valuesByPeriod: results.netPay,
      percentage: calculatePercentage(results.netPay.annually, grossAnnual),
      isHighlight: true,
    },
    {
      id: 'employer-ni',
      kind: 'employerNI',
      category: 'Employers NI',
      annual: results.employerNI,
      percentage: calculatePercentage(results.employerNI, grossAnnual),
    },
  );

  if (previousYearResults) {
    rows.push({
      id: 'year-change',
      kind: 'yearChange',
      category: `Net Change from ${previousYearLabel}`,
      annual: yearChange,
      valuesByPeriod: periodDiff(results.netPay, previousYearResults.netPay),
      percentage: calculatePercentage(yearChange, previousYearResults.netPay.annually),
    });
  }

  return rows;
}

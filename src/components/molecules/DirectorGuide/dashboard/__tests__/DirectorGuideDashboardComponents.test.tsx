import { render, screen } from '@testing-library/react';
import { calculateSalaryScenario } from '@/lib/tax/strategyComparison';
import { useDirectorGuideStore } from '@/store/directorGuideStore';
import { DetailCards } from '../DetailCards';
import { SummaryCards } from '../SummaryCards';

jest.mock('@/lib/tax/strategyComparison', () => {
  const actual = jest.requireActual('@/lib/tax/strategyComparison');
  return {
    ...actual,
    calculateSalaryScenario: jest.fn(),
  };
});

const mockCalculateSalaryScenario = calculateSalaryScenario as jest.Mock;

function createStrategy(name: string, overrides: Partial<Record<string, number | string>> = {}) {
  return {
    name,
    salary: 12570,
    dividends: 20000,
    pension: 0,
    companyCarBIK: 0,
    employerNI: 1000,
    employeeNI: 500,
    incomeTax: 1500,
    corporationTax: 2000,
    dividendTax: 500,
    dividendPersonalAllowanceUsed: 0,
    dividendNilRateUsed: 0,
    dividendsSubjectToTax: 0,
    lossReliefUsed: 0,
    studentLoan: 0,
    totalPersonalTax: 2500,
    takeHome: 36000,
    taxableProfit: 20000,
    retainedProfit: 0,
    companyShortfall: 0,
    class1ANI: 0,
    ...overrides,
  };
}

function createComparison(overrides: Record<string, unknown> = {}) {
  return {
    grossProfit: 80000,
    grossProfitAfterPension: 80000,
    alreadyTaken: 0,
    availableForExtraction: 80000,
    strategies: {
      allSalary: createStrategy('All Salary', { takeHome: 32000 }),
      optimalMix: createStrategy('Baseline Mix', { salary: 12570, takeHome: 36000 }),
      allDividends: createStrategy('All Dividends', { salary: 0, takeHome: 30000 }),
    },
    recommended: 'optimalMix' as const,
    savingsVsAllSalary: 4000,
    ...overrides,
  };
}

function setStoreState(partial: Partial<ReturnType<typeof useDirectorGuideStore.getState>>) {
  useDirectorGuideStore.setState((state) => ({
    ...partial,
    calculatedFormData: partial.formData ?? state.formData,
    calculatedDraftScenario: {
      selectedStrategy: partial.selectedStrategy ?? state.selectedStrategy,
      sliderSalary: partial.sliderSalary ?? state.sliderSalary,
      profitWhatIfPercent: partial.profitWhatIfPercent ?? state.profitWhatIfPercent,
      objective: partial.objective ?? state.objective,
    },
    calculatedStrategy: partial.strategyComparison?.recommended ?? null,
  }));
}

describe('Director Intelligence dashboard components', () => {
  beforeEach(() => {
    const current = useDirectorGuideStore.getState();
    setStoreState({
      ...current,
      formData: {
        ...current.formData,
        mode: 'annual',
        region: 'rUK',
        revenue: 100000,
        expenses: 20000,
        pensionContribution: 0,
        otherIncome: 0,
        hasEmploymentAllowance: false,
        studentLoanPlans: [],
        companyCarBIK: 0,
      },
      strategyComparison: null,
      selectedStrategy: 'optimalMix',
      sliderSalary: null,
    });
    mockCalculateSalaryScenario.mockReset();
    mockCalculateSalaryScenario.mockReturnValue({
      salary: 20000,
      dividends: 15000,
      employerNI: 800,
      employeeNI: 400,
      incomeTax: 2500,
      corporationTax: 3000,
      dividendTax: 700,
      dividendPersonalAllowanceUsed: 0,
      dividendNilRateUsed: 0,
      dividendsSubjectToTax: 0,
      lossReliefUsed: 0,
      studentLoan: 0,
      pension: 0,
      companyCarBIK: 0,
      takeHome: 32000,
    });
  });

  describe('SummaryCards', () => {
    it('renders placeholders when no results', () => {
      render(<SummaryCards />);
      expect(screen.getByLabelText('Financial summary')).toBeInTheDocument();
      expect(screen.getAllByText('—').length).toBeGreaterThan(0);
    });

    it('renders values when comparison exists', () => {
      setStoreState({ strategyComparison: createComparison() as never });

      const { container } = render(<SummaryCards />);
      const summary = screen.getByLabelText('Financial summary');
      expect(screen.getByText('Average Monthly Take-Home')).toBeInTheDocument();
      expect(screen.getByText('Annual Dividends')).toBeInTheDocument();
      expect(summary.className).toContain('auto-fit');
      expect(container.querySelector('.text-gradient-brand')).not.toBeInTheDocument();
      expect(container.querySelector('[class*="bg-gradient"]')).not.toBeInTheDocument();
    });

    it('keeps the recommendation when a slider value exists', () => {
      setStoreState({ strategyComparison: createComparison() as never, sliderSalary: 20000 });

      render(<SummaryCards />);
      expect(mockCalculateSalaryScenario).not.toHaveBeenCalled();
    });

    it('shows the cash-limited monthly draw, including zero', () => {
      const current = useDirectorGuideStore.getState();
      setStoreState({
        strategyComparison: createComparison() as never,
        formData: { ...current.formData, mode: 'monthly' },
      });

      render(<SummaryCards monthlyDraw={0} />);
      expect(
        screen.getByRole('article', { name: 'Estimated draw this month of £0' }),
      ).toBeVisible();
    });
  });

  describe('DetailCards', () => {
    it('renders the company and personal workings', () => {
      setStoreState({ strategyComparison: createComparison() as never });

      render(<DetailCards />);
      expect(screen.getByText('Personal Take-Home')).toBeInTheDocument();
      expect(screen.getByText('Dividend Breakdown')).toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'Corporation Tax' })).toBeInTheDocument();
      expect(screen.getByText('Company Allocation')).toBeInTheDocument();
    });

    it('keeps the recommendation when a slider value exists', () => {
      setStoreState({ strategyComparison: createComparison() as never, sliderSalary: 20000 });

      render(<DetailCards />);
      expect(mockCalculateSalaryScenario).not.toHaveBeenCalled();
    });
  });
});

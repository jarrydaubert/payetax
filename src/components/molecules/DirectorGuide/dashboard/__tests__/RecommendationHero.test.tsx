import { render, screen } from '@testing-library/react';
import { RecommendationHero } from '../RecommendationHero';

const mockUseActiveDirectorScenario = jest.fn();

jest.mock('@/components/molecules/DirectorGuide/calculator/useActiveDirectorScenario', () => ({
  useActiveDirectorScenario: () => mockUseActiveDirectorScenario(),
}));

function strategy(overrides: Record<string, number> = {}) {
  return {
    salary: 12570,
    dividends: 40000,
    employerNI: 0,
    employeeNI: 0,
    incomeTax: 2000,
    corporationTax: 8000,
    dividendTax: 3000,
    studentLoan: 0,
    pension: 0,
    companyCarBIK: 0,
    totalPersonalTax: 5000,
    takeHome: 45000,
    ...overrides,
  };
}

function comparison(recommended: 'allSalary' | 'optimalMix' | 'allDividends', savings: number) {
  return {
    grossProfit: 60000,
    grossProfitAfterPension: 60000,
    recommended,
    savingsVsAllSalary: savings,
    strategies: {
      allSalary: strategy({ takeHome: 41000 }),
      optimalMix: strategy({ takeHome: 45000 }),
      allDividends: strategy({ takeHome: 43000 }),
    },
  };
}

describe('RecommendationHero', () => {
  it('renders the recommended strategy with take-home and projected budgets', () => {
    const result = comparison('optimalMix', 4000);
    mockUseActiveDirectorScenario.mockReturnValue({
      comparison: result,
      selectedStrategy: 'optimalMix',
      isRecommended: true,
      activeScenarioName: 'Baseline Mix',
      financials: {
        companyTaxBudget: 8000,
        personalBudget: 5000,
        scenario: result.strategies.optimalMix,
      },
      activeScenario: result.strategies.optimalMix,
    });

    render(<RecommendationHero />);

    expect(screen.getByText('Baseline Mix')).toBeInTheDocument();
    expect(screen.getByText('£45,000.00')).toBeInTheDocument();
    expect(screen.getByText('Company tax and NI budget')).toBeInTheDocument();
    expect(screen.getByText('Personal tax budget')).toBeInTheDocument();
  });

  it('uses the same option name when all-salary is recommended', () => {
    const result = comparison('allSalary', 0);
    mockUseActiveDirectorScenario.mockReturnValue({
      comparison: result,
      selectedStrategy: 'allSalary',
      isRecommended: true,
      activeScenarioName: 'All Salary',
      financials: {
        companyTaxBudget: 8000,
        personalBudget: 5000,
        scenario: result.strategies.allSalary,
      },
      activeScenario: result.strategies.allSalary,
    });

    render(<RecommendationHero />);

    expect(screen.getByText('All Salary')).toBeInTheDocument();
    expect(screen.getByText('Company tax and NI budget')).toBeInTheDocument();
  });

  it('renders nothing without a positive-profit comparison', () => {
    mockUseActiveDirectorScenario.mockReturnValue({ comparison: null });
    const { container } = render(<RecommendationHero />);
    expect(container).toBeEmptyDOMElement();
  });
});

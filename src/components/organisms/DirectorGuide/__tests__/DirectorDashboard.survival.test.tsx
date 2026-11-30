import { render, screen } from '@testing-library/react';
import { useDirectorGuideStore } from '@/store/directorGuideStore';
import { DirectorDashboard } from '../DirectorDashboard';

jest.mock('@/lib/directorGuideAnalytics', () => ({
  trackGuideReset: jest.fn(),
  trackGuideStarted: jest.fn(),
  trackResultsShown: jest.fn(),
  trackCalculationRun: jest.fn(),
  trackWarningShown: jest.fn(),
  trackModeChanged: jest.fn(),
  trackSafeDrawCalculated: jest.fn(),
  trackBufferShortfallShown: jest.fn(),
}));

function createEmptyComparison(grossProfit: number) {
  const emptyStrategy = {
    name: '—',
    salary: 0,
    dividends: 0,
    pension: 0,
    companyCarBIK: 0,
    employerNI: 0,
    employeeNI: 0,
    incomeTax: 0,
    corporationTax: 0,
    dividendTax: 0,
    dividendPersonalAllowanceUsed: 0,
    dividendNilRateUsed: 0,
    dividendsSubjectToTax: 0,
    lossReliefUsed: 0,
    studentLoan: 0,
    totalPersonalTax: 0,
    takeHome: 0,
  };

  return {
    grossProfit,
    grossProfitAfterPension: grossProfit,
    alreadyTaken: 0,
    availableForExtraction: 0,
    strategies: {
      allSalary: { ...emptyStrategy, name: 'All Salary' },
      optimalMix: { ...emptyStrategy, name: 'Baseline Mix' },
      allDividends: { ...emptyStrategy, name: 'All Dividends' },
    },
    recommended: 'optimalMix' as const,
    savingsVsAllSalary: 0,
  };
}

describe('DirectorDashboard (Survival Mode)', () => {
  beforeEach(() => {
    const current = useDirectorGuideStore.getState();
    useDirectorGuideStore.setState({
      formData: {
        ...current.formData,
        region: undefined,
        revenue: undefined,
        expenses: undefined,
      },
      strategyComparison: null,
      results: null,
      error: null,
    } as never);
  });

  test('renders Survival Mode state and hides strategy UI when profit <= 0', () => {
    // A displayed result must come from complete inputs, or the dashboard invalidates it.
    const current = useDirectorGuideStore.getState();
    const formData = {
      ...current.formData,
      region: 'rUK' as const,
      revenue: 90000,
      expenses: 90000,
    };
    useDirectorGuideStore.setState({
      formData,
      calculatedFormData: formData,
      calculatedDraftScenario: {
        selectedStrategy: null,
        sliderSalary: null,
        profitWhatIfPercent: 0,
        objective: 'maximizeTakeHome',
      },
      calculatedStrategy: 'optimalMix',
      strategyComparison: createEmptyComparison(0) as never,
    } as never);

    render(<DirectorDashboard />);

    expect(screen.getByTestId('director-survival-mode')).toBeInTheDocument();
    expect(
      screen.getByText(
        /projected loss before director payroll|no projected profit before director payroll/i,
      ),
    ).toBeInTheDocument();
    expect(screen.getAllByText('Key Dates').length).toBeGreaterThan(0);

    // These are only meaningful when there is positive profit.
    expect(screen.queryByText(/Drag to explore different salary levels/i)).not.toBeInTheDocument();
    expect(screen.queryByText('Choose Your Strategy')).not.toBeInTheDocument();
  });
});

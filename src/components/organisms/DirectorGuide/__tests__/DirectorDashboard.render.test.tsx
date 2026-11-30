import { act, fireEvent, render, screen, within } from '@testing-library/react';
import type { ReactNode, Ref } from 'react';
import { trackGuideReset } from '@/lib/directorGuideAnalytics';
import { useDirectorGuideStore } from '@/store/directorGuideStore';
import { DirectorDashboard } from '../DirectorDashboard';

jest.mock('@/lib/directorGuideAnalytics', () => ({
  trackGuideReset: jest.fn(),
  trackGuideStarted: jest.fn(),
  trackResultsShown: jest.fn(),
  trackCalculationRun: jest.fn(),
  trackModeChanged: jest.fn(),
  trackSafeDrawCalculated: jest.fn(),
  trackBufferShortfallShown: jest.fn(),
}));

jest.mock('@/components/molecules/DirectorGuide/calculator', () => ({
  KeyDates: () => <div>Key Dates</div>,
  PensionGapWarning: () => <div>Pension Gap Warning</div>,
  SalarySlider: () => <div>Salary Slider</div>,
  StrategyComparisonTable: ({ onEditCurrentPay }: { onEditCurrentPay: () => void }) => (
    <div>
      <p>Strategy Comparison</p>
      <button type='button' onClick={onEditCurrentPay}>
        Compare my current pay
      </button>
    </div>
  ),
  TaxPots: () => <div>Tax Pots</div>,
}));

jest.mock('@/components/molecules/DirectorGuide/dashboard', () => ({
  DetailCards: () => <div>Detail Cards</div>,
  DirectorWarnings: ({ children }: { children?: ReactNode }) => <div>{children}</div>,
  InputsPanel: ({
    onReset,
    currentPayRef,
  }: {
    onReset: () => void;
    currentPayRef: Ref<HTMLDetailsElement>;
  }) => (
    <>
      <button type='button' onClick={onReset}>
        Inputs Panel
      </button>
      <details ref={currentPayRef}>
        <summary>Compare my current pay</summary>
      </details>
    </>
  ),
  RecommendationHero: () => <div>Recommendation Hero</div>,
  SurvivalModePanel: () => <div data-testid='director-survival-mode'>Survival Mode</div>,
}));

jest.mock('@/components/molecules/DirectorGuide/EmailResultsDialog', () => ({
  EmailResultsDialog: ({ open }: { open: boolean }) => (open ? <div>Results Dialog</div> : null),
}));

function createComparison(grossProfit: number) {
  const emptyStrategy = {
    name: 'All Salary',
    salary: 12570,
    dividends: 20000,
    pension: 0,
    companyCarBIK: 0,
    employerNI: 1000,
    class1ANI: 0,
    employeeNI: 500,
    incomeTax: 1500,
    corporationTax: 2000,
    taxableProfit: 0,
    dividendTax: 500,
    dividendPersonalAllowanceUsed: 0,
    dividendNilRateUsed: 0,
    dividendsSubjectToTax: 0,
    lossReliefUsed: 0,
    studentLoan: 0,
    totalPersonalTax: 2500,
    retainedProfit: 0,
    companyShortfall: 0,
    takeHome: 35000,
  };

  return {
    grossProfit,
    grossProfitAfterPension: grossProfit,
    alreadyTaken: 0,
    availableForExtraction: grossProfit,
    strategies: {
      allSalary: { ...emptyStrategy, name: 'All Salary' },
      optimalMix: { ...emptyStrategy, name: 'Baseline Mix' },
      allDividends: { ...emptyStrategy, name: 'All Dividends' },
    },
    recommended: 'optimalMix' as const,
    savingsVsAllSalary: 0,
  };
}

/**
 * A displayed result must come from complete, valid inputs: the dashboard invalidates any result
 * whose inputs are incomplete (DI-02), so fixtures pair a comparison with the inputs behind it.
 */
function setCurrentResult(
  grossProfit: number,
  formData: Partial<ReturnType<typeof useDirectorGuideStore.getState>['formData']> = {},
) {
  const current = useDirectorGuideStore.getState();
  useDirectorGuideStore.setState({
    formData: {
      ...current.formData,
      region: 'rUK',
      revenue: grossProfit + 20000,
      expenses: 20000,
      ...formData,
    },
    strategyComparison: createComparison(grossProfit) as never,
  } as never);
  useDirectorGuideStore.setState({
    calculatedFormData: useDirectorGuideStore.getState().formData,
    calculatedDraftScenario: {
      selectedStrategy: null,
      sliderSalary: null,
      profitWhatIfPercent: 0,
      objective: 'maximizeTakeHome',
    },
    calculatedStrategy: 'optimalMix',
  });
}

describe('DirectorDashboard (normal mode)', () => {
  beforeEach(() => {
    // Start every test from default inputs (mode, monthly fields, input errors) without tracking.
    useDirectorGuideStore.getState().clearStaleState();
    jest.clearAllMocks();
    localStorage.clear();
    const current = useDirectorGuideStore.getState();
    useDirectorGuideStore.setState({
      ...current,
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

  it('renders the main flow when comparison is available', () => {
    setCurrentResult(80000);

    render(<DirectorDashboard />);

    expect(screen.getByText('Recommendation Hero')).toBeInTheDocument();
    expect(screen.getByText('Strategy Comparison')).toBeInTheDocument();
    expect(screen.getByText(/Save this breakdown for your records/i)).toBeInTheDocument();
  });

  it('opens and focuses the current-pay form from the submitted comparison', () => {
    setCurrentResult(80000);
    render(<DirectorDashboard />);

    const comparison = screen.getByRole('region', { name: 'Strategy comparison' });
    const summary = screen.getByText('Compare my current pay', { selector: 'summary' });
    const scroll = jest.fn();
    Object.defineProperty(summary, 'scrollIntoView', { value: scroll });
    expect(summary.closest('details')).not.toHaveAttribute('open');

    fireEvent.click(within(comparison).getByRole('button', { name: 'Compare my current pay' }));

    expect(summary.closest('details')).toHaveAttribute('open');
    expect(summary).toHaveFocus();
    expect(scroll).toHaveBeenCalledWith({ block: 'center' });
    expect(screen.getByRole('heading', { name: 'Your results' })).toBeVisible();
  });

  it('returns focus to the form and withholds the annual answer when planning monthly cash', () => {
    setCurrentResult(80000);
    render(<DirectorDashboard />);

    const heading = screen.getByRole('heading', { name: 'Your numbers' });
    const scroll = jest.fn();
    Object.defineProperty(heading, 'scrollIntoView', { value: scroll });

    fireEvent.click(screen.getByRole('button', { name: 'Plan company cash' }));

    expect(heading).toHaveFocus();
    expect(scroll).toHaveBeenCalledWith({ block: 'start' });
    expect(useDirectorGuideStore.getState().formData.mode).toBe('monthly');
    expect(screen.queryByRole('heading', { name: 'Your results' })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Email My Results' })).not.toBeInTheDocument();
  });

  it('explains the separate PAYE basis and flags when earnings may need to be combined', () => {
    setCurrentResult(80000, { hasOtherPAYEEmployment: true });
    render(<DirectorDashboard />);
    const notes = screen.getByRole('region', { name: 'About this estimate' });
    expect(notes).toHaveTextContent(
      'annual director National Insurance thresholds to pay from this company',
    );
    expect(notes).toHaveTextContent('your other job has a separate National Insurance calculation');
    expect(notes).toHaveTextContent('earnings must be combined');
    expect(notes).toHaveTextContent('employers carry on business in association');
    expect(notes).not.toHaveTextContent('annual allowance');
  });

  it.each([false, true])(
    'warns about a personal pension tax charge, including when already in expenses (%s)',
    (alreadyDeducted) => {
      setCurrentResult(80000, {
        pensionContribution: 1000,
        isPensionAlreadyDeducted: alreadyDeducted,
      });
      render(<DirectorDashboard />);
      const notes = screen.getByRole('region', { name: 'About this estimate' });
      expect(notes).toHaveTextContent('annual allowance across all your pensions');
      expect(notes).toHaveTextContent(
        'Going over your available allowance may mean a personal tax charge',
      );
      expect(notes).toHaveTextContent('not included in this estimate');
      expect(notes).toHaveTextContent(
        'Unused allowance from the previous three tax years may help',
      );
      expect(notes).toHaveTextContent(
        /high income or some pension withdrawals can reduce your allowance/i,
      );
      expect(notes).not.toHaveTextContent('restrict the relief');
      expect(notes).not.toHaveTextContent('other PAYE employment');
    },
  );

  it('keeps estimate notes hidden when their existing input conditions are absent', () => {
    setCurrentResult(80000);
    render(<DirectorDashboard />);
    expect(screen.queryByRole('region', { name: 'About this estimate' })).not.toBeInTheDocument();
  });

  it('does not show estimate notes without a result, even with relevant inputs', () => {
    const current = useDirectorGuideStore.getState();
    useDirectorGuideStore.setState({
      formData: { ...current.formData, hasOtherPAYEEmployment: true, pensionContribution: 1000 },
    });
    render(<DirectorDashboard />);
    expect(screen.queryByRole('region', { name: 'About this estimate' })).not.toBeInTheDocument();
  });

  it('keeps the monthly draw and buffer on the submitted strategy', () => {
    setCurrentResult(80000, {
      mode: 'monthly',
      monthlyIncome: 3000,
      monthlyExpenses: 1000,
      minimumMonthlyDraw: 900,
      cashInBank: 11000,
      runwayMonths: 3,
    });
    const comparison = createComparison(80000);
    comparison.strategies.allSalary.takeHome = 600;
    comparison.strategies.allDividends.corporationTax = 5000;
    comparison.strategies.allDividends.employerNI = 0;
    useDirectorGuideStore.setState({
      strategyComparison: comparison as never,
      monthlyModeOutput: {
        monthsRemaining: 6,
        projectedRevenue: 18000,
        projectedExpenses: 6000,
      },
    });

    render(<DirectorDashboard />);
    const drawPanel = () =>
      screen.queryByRole('heading', { name: 'Estimated draw this month' })?.parentElement ?? null;
    const drawAmount = () =>
      screen.getByRole('heading', { name: 'Estimated draw this month' }).nextElementSibling;
    // The £5,700 buffer leaves £2,300 after the baseline's £3,000 reserve.
    expect(drawAmount()).toHaveTextContent(/^£2,300\.00$/);
    expect(screen.getByText('£5,700.00')).toBeInTheDocument();

    act(() => useDirectorGuideStore.getState().setSelectedStrategy('allDividends'));
    expect(drawPanel()).not.toBeInTheDocument();
    expect(screen.queryByText(/£600\.00\/mo below your spending target/)).not.toBeInTheDocument();

    act(() => {
      const state = useDirectorGuideStore.getState();
      state.setSliderSalary(50000);
      state.setProfitWhatIfPercent(-45);
      state.setObjective('minimizeNI');
    });
    expect(drawPanel()).not.toBeInTheDocument();

    // All Dividends holds £2,000 more in company tax reserves than the recommendation.
    act(() =>
      useDirectorGuideStore.setState({
        calculatedStrategy: 'allDividends',
        calculatedDraftScenario: {
          selectedStrategy: 'allDividends',
          sliderSalary: 50000,
          profitWhatIfPercent: -45,
          objective: 'minimizeNI',
        },
      }),
    );
    expect(drawAmount()).toHaveTextContent(/^£300\.00$/);
    expect(screen.getByText(/£600\.00\/mo below your spending target/)).toBeInTheDocument();

    act(() => useDirectorGuideStore.getState().setCashInBank(12000));
    expect(
      screen.queryByRole('heading', { name: 'Estimated draw this month' }),
    ).not.toBeInTheDocument();
  });

  it('opens the email dialog when CTA is clicked', () => {
    setCurrentResult(80000);

    render(<DirectorDashboard />);
    fireEvent.click(screen.getByText('Email My Results'));

    expect(screen.getByText('Results Dialog')).toBeInTheDocument();
  });

  describe('stale results (DI-02)', () => {
    const expectResultAndEmailAvailable = () => {
      expect(screen.getByText('Recommendation Hero')).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Email My Results' })).toBeInTheDocument();
    };
    const expectResultAndEmailRemoved = () => {
      expect(screen.queryByText('Recommendation Hero')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Email My Results' })).not.toBeInTheDocument();

      expect(useDirectorGuideStore.getState().strategyComparison).not.toBeNull();
    };

    it.each([
      ['revenue', () => useDirectorGuideStore.getState().setRevenue(undefined)],
      ['expenses', () => useDirectorGuideStore.getState().setExpenses(undefined)],
    ])('removes the result and disables email when %s is cleared', (_field, clear) => {
      setCurrentResult(80000);
      render(<DirectorDashboard />);
      expectResultAndEmailAvailable();

      act(() => clear());

      expectResultAndEmailRemoved();
      expect(screen.getByText(/Select Calculate in Your Numbers/i)).toBeVisible();
    });

    it('removes the result when switching to an incomplete monthly form', () => {
      setCurrentResult(80000);
      render(<DirectorDashboard />);
      expectResultAndEmailAvailable();

      act(() => useDirectorGuideStore.getState().setMode('monthly'));

      expectResultAndEmailRemoved();
    });

    it('pauses results and disables email while any amount is invalid', () => {
      setCurrentResult(80000);
      render(<DirectorDashboard />);
      expectResultAndEmailAvailable();

      act(() =>
        useDirectorGuideStore
          .getState()
          .setInputError('expenses', { text: 'abc', error: 'Enter an amount' }),
      );

      expectResultAndEmailRemoved();
      expect(screen.getByTestId('director-results-paused')).toHaveTextContent(
        /Results are paused until every amount is valid/,
      );
    });

    it('closes an open email dialog when its result is invalidated', () => {
      setCurrentResult(80000);
      render(<DirectorDashboard />);
      fireEvent.click(screen.getByRole('button', { name: 'Email My Results' }));
      expect(screen.getByText('Results Dialog')).toBeInTheDocument();

      act(() => useDirectorGuideStore.getState().setRevenue(undefined));

      expect(screen.queryByText('Results Dialog')).not.toBeInTheDocument();
    });
  });

  it('shows the calculator and four shortcuts before any comparison', () => {
    render(<DirectorDashboard />);
    expect(screen.getByRole('region', { name: 'Director calculator' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Compare my pay' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Plan company cash' })).toBeVisible();
    expect(screen.getByRole('link', { name: 'Tax and deadlines' })).toHaveAttribute(
      'href',
      '#director-deadlines',
    );
    expect(screen.getByRole('link', { name: 'Check my figures' })).toHaveAttribute(
      'href',
      '#director-records',
    );
  });

  it('tracks one reset event for one reset click', () => {
    const current = useDirectorGuideStore.getState();
    useDirectorGuideStore.setState({
      formData: {
        ...current.formData,
        region: 'rUK',
        revenue: 90000,
        expenses: 20000,
      },
    } as never);

    render(<DirectorDashboard />);

    fireEvent.click(screen.getByRole('button', { name: 'Inputs Panel' }));

    expect(trackGuideReset).toHaveBeenCalledTimes(1);
    expect(useDirectorGuideStore.getState().formData.revenue).toBeUndefined();
  });
});

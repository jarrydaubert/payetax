import { fireEvent, render, screen } from '@testing-library/react';
import { trackCalendarDownloaded } from '@/lib/directorGuideAnalytics';
import { calculateSalaryScenario } from '@/lib/tax/strategyComparison';
import { useDirectorGuideStore } from '@/store/directorGuideStore';
import { DirectorWarnings } from '../../dashboard/DirectorWarnings';
import { KeyDates } from '../KeyDates';
import { PensionGapWarning } from '../PensionGapWarning';
import { SalarySlider } from '../SalarySlider';
import { StrategyComparisonTable } from '../StrategyComparisonTable';
import { TaxPots } from '../TaxPots';

jest.mock('@/lib/tax/strategyComparison', () => {
  const actual = jest.requireActual('@/lib/tax/strategyComparison');
  return {
    ...actual,
    calculateSalaryScenario: jest.fn(),
  };
});

jest.mock('@/components/ui/slider', () => ({
  Slider: ({
    'data-testid': testId,
    value,
    onValueChange,
    min,
    max,
    step,
  }: {
    'data-testid'?: string;
    value: number[];
    onValueChange: (v: number[]) => void;
    min: number;
    max: number;
    step?: number;
  }) => (
    <button
      type='button'
      data-testid={testId ?? 'slider'}
      data-value={value?.[0]}
      data-min={min}
      data-max={max}
      data-step={step}
      onClick={() => onValueChange([testId === 'director-profit-slider' ? 10 : 20000])}
    />
  ),
}));

jest.mock('@/lib/directorGuideAnalytics', () => ({
  trackStrategySelected: jest.fn(),
  trackCalendarDownloaded: jest.fn(),
}));

const mockCalculateSalaryScenario = calculateSalaryScenario as jest.Mock;
const mockTrackCalendarDownloaded = trackCalendarDownloaded as jest.MockedFunction<
  typeof trackCalendarDownloaded
>;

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
    takeHome: 35000,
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
      optimalMix: createStrategy('Baseline Mix', {
        salary: 7000,
        takeHome: 36000,
        totalPersonalTax: 1500,
      }),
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

describe('Director Intelligence calculator components', () => {
  beforeEach(() => {
    const current = useDirectorGuideStore.getState();
    setStoreState({
      ...current,
      formData: {
        ...current.formData,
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
      profitWhatIfPercent: 0,
      objective: 'maximizeTakeHome',
    });
    mockCalculateSalaryScenario.mockReset();
    mockTrackCalendarDownloaded.mockClear();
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
      studentLoan: 200,
      pension: 0,
      companyCarBIK: 0,
      takeHome: 32000,
    });
  });

  describe('PensionGapWarning', () => {
    it('shows a potential NI contribution at the annual Lower Earnings Limit', () => {
      setStoreState({
        strategyComparison: createComparison({
          strategies: {
            allSalary: createStrategy('All Salary'),
            optimalMix: createStrategy('Baseline Mix', { salary: 6708 }),
            allDividends: createStrategy('All Dividends'),
          },
        }) as never,
      });

      render(<PensionGapWarning />);
      expect(
        screen.getByText(/reaches the annual Lower Earnings Limit of £6,708/i),
      ).toHaveTextContent('Pay at this level may help build a qualifying year.');
    });

    it('describes pay just below the limit without estimating a cost or recommending more salary', () => {
      setStoreState({
        strategyComparison: createComparison({
          strategies: {
            allSalary: createStrategy('All Salary'),
            optimalMix: createStrategy('Baseline Mix', { salary: 6707 }),
            allDividends: createStrategy('All Dividends'),
          },
        }) as never,
      });

      render(<PensionGapWarning />);
      expect(screen.getByText(/is below the annual Lower Earnings Limit/i)).toBeVisible();
      expect(screen.queryByText(/increase to|employer cost|company pays/i)).not.toBeInTheDocument();
    });

    it('acknowledges other qualifying contributions and credits at zero director salary', () => {
      setStoreState({
        strategyComparison: createComparison({
          strategies: {
            allSalary: createStrategy('All Salary'),
            optimalMix: createStrategy('Baseline Mix', { salary: 0 }),
            allDividends: createStrategy('All Dividends'),
          },
        }) as never,
      });

      render(<PensionGapWarning />);
      expect(
        screen.getByText(/Other work, voluntary contributions and NI credits may also count/i),
      ).toBeVisible();
      expect(
        screen.getByRole('link', { name: /Check your National Insurance record/i }),
      ).toHaveAttribute('href', 'https://www.gov.uk/check-national-insurance-record');
      expect(screen.queryByText(/No Credits This Year/i)).not.toBeInTheDocument();
    });
  });

  describe('SalarySlider', () => {
    it('uses draft bounds without exposing a submitted strategy and preserves the staged salary', () => {
      setStoreState({
        strategyComparison: createComparison() as never,
        formData: {
          ...useDirectorGuideStore.getState().formData,
          revenue: 100000,
          expenses: 20000,
        },
      });

      render(<SalarySlider />);
      const salarySlider = screen.getByTestId('director-salary-slider');
      const profitSlider = screen.getByTestId('director-profit-slider');

      expect(salarySlider).toHaveAttribute('data-value', '0');
      expect(salarySlider).toHaveAttribute('data-max', '80000');
      expect(profitSlider.getAttribute('data-value')).toBe('0');
      expect(useDirectorGuideStore.getState().sliderSalary).toBeNull();

      fireEvent.click(salarySlider);
      expect(useDirectorGuideStore.getState().sliderSalary).toBe(20000);

      fireEvent.click(profitSlider);
      expect(useDirectorGuideStore.getState().profitWhatIfPercent).toBe(10);
      expect(useDirectorGuideStore.getState().sliderSalary).toBe(20000);
      fireEvent.click(screen.getByRole('button', { name: 'Reset profit adjustment' }));
      expect(useDirectorGuideStore.getState().profitWhatIfPercent).toBe(0);
      expect(useDirectorGuideStore.getState().sliderSalary).toBe(20000);
    });
  });

  describe('StrategyComparisonTable', () => {
    it('renders aligned options and names the take-home comparator', () => {
      setStoreState({ strategyComparison: createComparison() as never });

      render(<StrategyComparisonTable />);
      expect(screen.getByRole('table', { name: 'Full-year pay options' })).toBeInTheDocument();
      expect(screen.getByText(/Salary and dividends are full-year estimates/)).toBeVisible();
      expect(
        screen.getByText(/Take-home difference is shown against Baseline Mix/i),
      ).toBeInTheDocument();
      expect(screen.getByText('-£4,000.00')).toBeInTheDocument();
      expect(screen.getByText('Reference')).toBeInTheDocument();
    });

    it.each([
      ['equal amounts', 7000, 20000, 7000, 20000, [], []],
      [
        'salary 1p over, dividends under',
        7000.01,
        1000,
        7000,
        20000,
        ['£7,000.01', '£7,000.00'],
        [],
      ],
      [
        'dividends 1p over, salary under',
        1000,
        20000.01,
        7000,
        20000,
        [],
        ['£20,000.01', '£20,000.00'],
      ],
      [
        'both over',
        8000,
        21000,
        7000,
        20000,
        ['£8,000.00', '£7,000.00'],
        ['£21,000.00', '£20,000.00'],
      ],
      ['zero proposed salary', 0.01, 0, 0, 20000, ['£0.01', '£0.00'], []],
      ['zero proposed dividends', 0, 0.01, 7000, 0, [], ['£0.01', '£0.00']],
      ['zero paid and proposed', 0, 0, 0, 0, [], []],
    ])(
      'reports only the already-paid conflicts for %s',
      (_, ytdSalary, ytdDividends, salary, dividends, salaryAmounts, dividendAmounts) => {
        const comparison = createComparison();
        setStoreState({
          formData: { ...useDirectorGuideStore.getState().formData, ytdSalary, ytdDividends },
          strategyComparison: {
            ...comparison,
            strategies: {
              ...comparison.strategies,
              optimalMix: createStrategy('Baseline Mix', { salary, dividends }),
            },
          } as never,
        });

        render(<DirectorWarnings />);

        expect(
          screen.queryByText(/Salary already paid .* exceeds/)?.textContent?.match(/£[\d,.]+/g) ??
            [],
        ).toEqual(salaryAmounts);
        expect(
          screen.queryByText(/Dividends already paid .* exceed/)?.textContent?.match(/£[\d,.]+/g) ??
            [],
        ).toEqual(dividendAmounts);
      },
    );

    it('shows costing message and Your Setup warning when applicable', () => {
      const comparison = createComparison({
        strategies: {
          allSalary: createStrategy('All Salary'),
          optimalMix: createStrategy('Baseline Mix', {
            totalPersonalTax: 100,
            employerNI: 100,
            corporationTax: 100,
            takeHome: 36000,
          }),
          allDividends: createStrategy('All Dividends'),
          yourSetup: {
            ...createStrategy('Your Setup', { salary: 30000, dividends: 40000, takeHome: 34500 }),
            deltaVsOptimal: 1500,
            exceedsProfit: true,
          },
        },
      });

      setStoreState({ strategyComparison: comparison as never, sliderSalary: 20000 });

      render(<StrategyComparisonTable />);
      expect(screen.getByText('-£1,500.00')).toBeInTheDocument();
      expect(screen.getByRole('rowheader', { name: /Your current pay/ })).toBeInTheDocument();
      expect(
        screen.getByText(/Salary, dividends and company taxes exceed available/),
      ).toBeInTheDocument();
    });

    it('shows a direct entry action without an empty current-pay row', () => {
      setStoreState({ strategyComparison: createComparison() as never });
      const edit = jest.fn();
      render(<StrategyComparisonTable onEditCurrentPay={edit} />);

      expect(screen.queryByRole('rowheader', { name: 'Your current pay' })).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Compare my current pay' }));
      expect(edit).toHaveBeenCalledTimes(1);
    });

    it('renders submitted strategy rows as comparisons without draft controls', () => {
      setStoreState({ strategyComparison: createComparison() as never });
      render(<StrategyComparisonTable />);
      expect(
        screen.getByRole('rowheader', { name: /^All Salary/ }).closest('tr'),
      ).toBeInTheDocument();
      expect(screen.queryByRole('button', { name: /All Salary/i })).not.toBeInTheDocument();
    });
  });

  describe('KeyDates', () => {
    it('downloads and tracks the current iCal file, then blocks a same-task click after a date edit', () => {
      const current = useDirectorGuideStore.getState();
      setStoreState({
        strategyComparison: createComparison() as never,
        formData: {
          ...current.formData,
          accountingPeriodEnd: '2026-12-31',
        },
      });

      const createObjectURLMock = jest.fn(() => 'blob:payetax-calendar');
      const revokeObjectURLMock = jest.fn();
      const originalCreateObjectURL = URL.createObjectURL;
      const originalRevokeObjectURL = URL.revokeObjectURL;
      Object.defineProperty(URL, 'createObjectURL', {
        configurable: true,
        writable: true,
        value: createObjectURLMock,
      });
      Object.defineProperty(URL, 'revokeObjectURL', {
        configurable: true,
        writable: true,
        value: revokeObjectURLMock,
      });

      const anchorClickSpy = jest
        .spyOn(HTMLAnchorElement.prototype, 'click')
        .mockImplementation(() => {});

      try {
        render(<KeyDates />);
        expect(screen.queryByText('Corporation Tax payment (standard)')).not.toBeInTheDocument();
        expect(screen.queryByRole('button', { name: /Download \.ics/i })).not.toBeInTheDocument();
        expect(createObjectURLMock).not.toHaveBeenCalled();

        fireEvent.click(
          screen.getByRole('checkbox', { name: /I checked the start and end with HMRC/ }),
        );
        expect(screen.getByText('1 Oct 2027')).toBeInTheDocument();
        const download = screen.getByRole('button', { name: /Download \.ics/i });
        fireEvent.click(download);

        expect(createObjectURLMock).toHaveBeenCalledTimes(1);
        expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:payetax-calendar');
        expect(mockTrackCalendarDownloaded).toHaveBeenCalledTimes(1);

        current.setAccountingPeriodEnd('2027-01-31');
        fireEvent.click(download);
        expect(createObjectURLMock).toHaveBeenCalledTimes(1);
        expect(mockTrackCalendarDownloaded).toHaveBeenCalledTimes(1);
      } finally {
        anchorClickSpy.mockRestore();
        Object.defineProperty(URL, 'createObjectURL', {
          configurable: true,
          writable: true,
          value: originalCreateObjectURL,
        });
        Object.defineProperty(URL, 'revokeObjectURL', {
          configurable: true,
          writable: true,
          value: originalRevokeObjectURL,
        });
      }
    });
  });

  describe('TaxPots', () => {
    it('renders company and personal pots with monthly totals', () => {
      setStoreState({ strategyComparison: createComparison() as never });

      render(<TaxPots />);
      expect(screen.getByText('Company tax and NI budget')).toBeInTheDocument();
      expect(screen.getByText('Personal tax budget')).toBeInTheDocument();
      expect(screen.getByText(/Illustrative annual budgets/i)).toBeInTheDocument();
    });

    it('keeps the recommended tax pots when a slider value exists', () => {
      setStoreState({ strategyComparison: createComparison() as never, sliderSalary: 20000 });

      render(<TaxPots />);
      expect(mockCalculateSalaryScenario).not.toHaveBeenCalled();
      expect(screen.getByText('Personal tax budget')).toBeInTheDocument();
    });
  });
});

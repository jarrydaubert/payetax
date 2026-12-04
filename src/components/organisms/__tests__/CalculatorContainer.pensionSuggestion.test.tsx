import { act, fireEvent, render, screen, waitFor } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { type PayPeriod, SCOTTISH_TAX_RATES } from '@/constants/taxRates';
import { parseCurrencyInput } from '@/lib/currencyInput';
import type { TaxCalculationResults } from '@/lib/tax';
import { useCalculatorStore } from '@/store/calculatorStore';
import payrollFixtures from '@/test/payeVerificationFixtures/salary-guides-payroll-2026-27.json';
import { CalculatorContainer } from '../CalculatorContainer';

// After £20k sacrifice from £120k, cash pay has the same tax/NI/net as the
// independently derived £100k payroll fixture. Never generate expectations from the engine.
const expected = payrollFixtures.scenarios.find(
  (scenario) => scenario.id === 'salary-guide-100k-base',
)?.expected;
if (!expected) throw new Error('Missing independent £100k payroll fixture');
const expectedTax = expected.incomeTaxAnnual;
const expectedNI = expected.nationalInsuranceAnnual;
const expectedAllowance = expected.taxFreeAmount;
if (expectedTax === undefined || expectedNI === undefined || expectedAllowance === undefined) {
  throw new Error('Missing tax, NI or allowance expectations in independent £100k payroll fixture');
}

const expectPayrollForCashPay = (result: TaxCalculationResults, cashPay: number) => {
  expect(result.taxFreeAmount).toBe(12570);
  expect(result.grossSalary.annually - result.pensionContribution.annually).toBeLessThanOrEqual(
    100000,
  );
  expect(result.incomeTax.annually).toBeLessThanOrEqual(expectedTax);
  expect(result.nationalInsurance.annually).toBeLessThanOrEqual(expectedNI);
  // Independent £100k fixture: Tables A free pay £1048.26, whole-pound taxable pay.
  // Extra sacrifice is in the 40% band. Each lost monthly taxable pound saves 40p;
  // final-penny truncation has the same fractional penny as the anchor fixture.
  const wholePoundsLost = Math.floor(100000 / 12 - 1048.26) - Math.floor(cashPay / 12 - 1048.26);
  const tax = (Math.round(expectedTax * 100) - wholePoundsLost * 40 * 12) / 100;
  // NI falls at 2% above £4189/month, after 8% on £1048–£4189.
  // Round monthly NI to pennies before annualising; do not round the annual 2% estimate.
  const ni = (Math.round(((4189 - 1048) * 0.08 + (cashPay / 12 - 4189) * 0.02) * 100) * 12) / 100;
  expect(result.incomeTax.annually).toBeCloseTo(tax, 2);
  expect(result.nationalInsurance.annually).toBeCloseTo(ni, 2);
  expect(result.netPay.annually).toBeCloseTo(cashPay - tax - ni, 2);
};

describe('Tax-trap pension suggestion (mounted real inputs, store and engine)', () => {
  beforeEach(() => {
    useCalculatorStore.getState().reset();
  });

  const periods: [PayPeriod, number, number][] = [
    ['annually', 1, 20000],
    ['monthly', 12, 1666.67],
    ['weekly', 52, 384.62],
  ];

  it('does not suggest a pension when adjusted net income is £100,000 to the penny', async () => {
    const user = userEvent.setup();
    useCalculatorStore.getState().setInput({
      salary: 132000.01,
      payPeriod: 'annually',
      taxYear: '2026-2027',
      taxCode: '',
      pensionContribution: 32000.01,
      pensionContributionType: 'amount',
      pensionMethod: 'salary-sacrifice',
    });
    render(<CalculatorContainer />);
    await user.click(screen.getByTestId('calculate-button'));

    const result = useCalculatorStore.getState().results;
    const adjustedIncome = result?.calculationBasis?.pay.adjustedNetIncome.annual;
    // The entered amounts differ by exactly £100,000. Binary subtraction lands just above it.
    expect(adjustedIncome).toBeGreaterThan(100000);
    expect(adjustedIncome).toBeCloseTo(100000, 2);
    expect(result?.taxFreeAmount).toBe(expectedAllowance);
    expect(result?.incomeTax.annually).toBe(expectedTax);
    expect(result?.nationalInsurance.annually).toBe(expectedNI);
    expect(result?.netPay.annually).toBeCloseTo(expected.netPayAnnual, 2);
    expect(screen.queryByText('Tax Trap Alert')).not.toBeInTheDocument();
  });

  it.each([
    ['one penny above the threshold', 132000.02, 32000.01, 0, 33000.01],
    ['the first £1 of allowance reduction', 132002, 32000, 1, 33000],
  ] as const)(
    'keeps the suggested addition for %s',
    async (_label, salary, pension, reduction, totalPension) => {
      const user = userEvent.setup();
      useCalculatorStore.getState().setInput({
        salary,
        payPeriod: 'annually',
        taxYear: '2026-2027',
        taxCode: '',
        pensionContribution: pension,
        pensionContributionType: 'amount',
        pensionMethod: 'salary-sacrifice',
      });
      render(<CalculatorContainer />);
      const calculate = screen.getByTestId('calculate-button');
      await user.click(calculate);

      const submitted = useCalculatorStore.getState().results;
      expect(submitted?.taxFreeAmount).toBe(expectedAllowance - reduction);
      const apply = await screen.findByRole('button', { name: 'Add £1,000 to Pension' });
      await user.click(apply);
      expect(useCalculatorStore.getState().input.pensionContribution).toBe(totalPension);
      expect(useCalculatorStore.getState().results).toBe(submitted);
      expect(useCalculatorStore.getState().results?.pensionContribution.annually).toBe(pension);

      await user.click(calculate);
      const recalculated = useCalculatorStore.getState().results;
      expect(recalculated?.pensionContribution.annually).toBe(totalPension);
      expect(recalculated?.taxFreeAmount).toBe(expectedAllowance);
      expect(screen.queryByText('Tax Trap Alert')).not.toBeInTheDocument();
    },
  );

  it.each([
    ['2023-2024', 'S1257L', 'Scotland', 6000, '£4,000'],
    ['2026-2027', '', 'rUK', 0, '£10,000'],
  ] as const)(
    'explains the Personal Allowance taper for the %s result with tax code %s',
    async (taxYear, taxCode, incomeTaxRegime, pensionContribution, suggestion) => {
      const user = userEvent.setup();
      const store = useCalculatorStore.getState();
      store.setRegion('England');
      store.setInput({
        salary: 110000,
        payPeriod: 'annually',
        taxYear,
        taxCode,
        pensionContribution,
        pensionContributionType: 'amount',
      });
      render(<CalculatorContainer />);
      await user.click(screen.getByTestId('calculate-button'));

      const apply = await screen.findByRole('button', { name: `Add ${suggestion} to Pension` });
      const alert = screen.getByText('Tax Trap Alert').closest('[role="status"]');
      expect(alert).toContainElement(apply);
      expect(alert).toHaveTextContent(/standard Personal Allowance.*adjusted net income.*£100,000/);
      expect(alert).toHaveTextContent('Your PAYE tax code may use a different allowance.');
      expect(alert).not.toHaveTextContent(/60%|£5,000/);
      const submittedResults = useCalculatorStore.getState().results;
      expect(submittedResults?.calculationBasis).toMatchObject({ taxYear, incomeTaxRegime });

      await user.click(apply);
      const updated = useCalculatorStore.getState();
      expect(updated.input.pensionContribution).toBe(10000);
      expect(updated.results).toBe(submittedResults);

      await user.click(screen.getByTestId('calculate-button'));
      await waitFor(() => expect(screen.queryByText('Tax Trap Alert')).not.toBeInTheDocument());
      expect(useCalculatorStore.getState().results?.pensionContribution.annually).toBe(10000);
    },
  );

  it('reads the threshold from the submitted year and tax-code regime', async () => {
    // Supported years and regimes currently share the same threshold.
    const threshold = jest.replaceProperty(
      SCOTTISH_TAX_RATES['2023-2024'],
      'personalAllowanceReductionThreshold',
      101000,
    );
    try {
      const user = userEvent.setup();
      const store = useCalculatorStore.getState();
      store.setRegion('England');
      store.setInput({
        salary: 110000,
        payPeriod: 'annually',
        taxYear: '2023-2024',
        taxCode: 'S1257L',
      });
      render(<CalculatorContainer />);
      await user.click(screen.getByTestId('calculate-button'));

      expect(
        await screen.findByText(/adjusted net income rises above £101,000/),
      ).toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Add £9,000 to Pension' })).toBeInTheDocument();
    } finally {
      threshold.restore();
    }
  });

  it('rejects a stale suggestion callback after a draft edit', async () => {
    const user = userEvent.setup();
    useCalculatorStore.getState().setInput({ salary: 110000, taxCode: '' });
    render(<CalculatorContainer />);
    await user.click(screen.getByTestId('calculate-button'));
    const apply = await screen.findByRole('button', { name: 'Add £10,000 to Pension' });
    act(() => {
      useCalculatorStore.getState().setPensionContribution(5);
      fireEvent.click(apply);
    });
    expect(useCalculatorStore.getState().input.pensionContribution).toBe(5);
    expect(useCalculatorStore.getState().input.pensionContributionType).toBe('percentage');
    expect(useCalculatorStore.getState().results?.grossSalary.annually).toBe(110000);
    expect(screen.getByRole('alert')).toHaveTextContent('before applying a pension suggestion');
    expect(apply).toBeInTheDocument();
  });

  it('rejects an old suggestion when another Calculate has replaced its result', async () => {
    const user = userEvent.setup();
    useCalculatorStore.getState().setInput({ salary: 110000, taxCode: '' });
    render(<CalculatorContainer />);
    await user.click(screen.getByTestId('calculate-button'));
    const apply = await screen.findByRole('button', { name: 'Add £10,000 to Pension' });
    act(() => {
      const store = useCalculatorStore.getState();
      store.setSalary(120000);
      store.calculate();
      fireEvent.click(apply);
    });
    expect(useCalculatorStore.getState().input.pensionContribution).toBe(0);
    expect(useCalculatorStore.getState().results?.grossSalary.annually).toBe(120000);
    expect(screen.queryByText(/added to your annual pension contribution/)).not.toBeInTheDocument();
    expect(screen.getByRole('button', { name: 'Add £20,000 to Pension' })).toBeInTheDocument();
  });

  it('returns to the initial prompt when Reset discards an applied suggestion', async () => {
    const user = userEvent.setup();
    useCalculatorStore.getState().setInput({ salary: 110000, taxCode: '' });
    render(<CalculatorContainer />);
    await user.click(screen.getByTestId('calculate-button'));
    await user.click(await screen.findByRole('button', { name: 'Add £10,000 to Pension' }));
    expect(screen.getByText(/added to your annual pension contribution/)).toHaveTextContent(
      'Calculate again',
    );

    await user.click(screen.getByRole('button', { name: /Reset/i }));
    await waitFor(() =>
      expect(
        screen.queryByText(/added to your annual pension contribution/),
      ).not.toBeInTheDocument(),
    );
    expect(screen.getByRole('heading', { name: 'Ready to Calculate' })).toBeVisible();
    await user.click(screen.getByTestId('pension-input'));
    await user.keyboard('5');
    await user.tab();
    expect(screen.queryByText(/added to your annual pension contribution/)).not.toBeInTheDocument();
  });

  describe.each(periods)('%s pay', (payPeriod, periodsPerYear, storedAmount) => {
    it.each([
      ['no pension', 'amount', 0, 20000],
      ['existing £ pension', 'amount', 6000, 14000],
      ['existing % pension', 'percentage', 5, 14000],
    ] as const)(
      'adds the annual suggestion to %s and waits for Calculate',
      async (_label, pensionContributionType, pension, addition) => {
        const user = userEvent.setup();
        useCalculatorStore.getState().setInput({
          salary: 120000 / periodsPerYear,
          payPeriod,
          taxYear: '2026-2027',
          taxCode: '',
          pensionContributionType,
          pensionContribution:
            pensionContributionType === 'amount' ? pension / periodsPerYear : pension,
        });
        render(<CalculatorContainer />);
        await user.click(screen.getByTestId('calculate-button'));
        const apply = await screen.findByRole('button', {
          name: `Add £${addition.toLocaleString('en-GB')} to Pension`,
        });

        const submitted = useCalculatorStore.getState();
        await user.click(apply);

        const state = useCalculatorStore.getState();
        expect(state.input.pensionContributionType).toBe('amount');
        expect(parseCurrencyInput(String(state.input.pensionContribution))).toEqual({
          status: 'valid',
          value: storedAmount,
        });
        expect(state.input.pensionContribution).toBe(storedAmount);
        expect(screen.getByTestId('pension-input')).toHaveValue(
          storedAmount.toLocaleString('en-GB', {
            minimumFractionDigits: 2,
            maximumFractionDigits: 2,
          }),
        );
        expect(state.results).toBe(submitted.results);
        expect(state.previousYearResults).toBe(submitted.previousYearResults);
        expect(
          screen.getByRole('button', { name: 'Email tax calculation results' }),
        ).toBeInTheDocument();
        expect(apply).toBeInTheDocument();
        expect(screen.getByText(/added to your annual pension contribution/)).toHaveTextContent(
          'Calculate again to update your results',
        );
        if (pensionContributionType === 'percentage') {
          expect(screen.getByText(/added to your annual pension contribution/)).toHaveTextContent(
            'Your existing 5% pension was converted to a £ amount',
          );
        }

        const annualPension = storedAmount * periodsPerYear;
        expect(annualPension).toBeGreaterThanOrEqual(20000);
        expect(annualPension - 20000).toBeLessThan(0.01 * periodsPerYear);
        if (payPeriod === 'annually') {
          expect(
            screen.getByText(/added to your annual pension contribution/),
          ).not.toHaveTextContent('Rounded up');
        } else {
          expect(screen.getByText(/added to your annual pension contribution/)).toHaveTextContent(
            'Rounded up to the next penny',
          );
        }

        await user.click(screen.getByTestId('calculate-button'));
        await waitFor(() => expect(useCalculatorStore.getState().results).not.toBeNull());
        const result = useCalculatorStore.getState().results;
        if (!result) throw new Error('Calculate did not produce results');
        expect(result.pensionContribution.annually).toBeCloseTo(annualPension, 2);
        if (payPeriod === 'annually') {
          expect(result.taxFreeAmount).toBe(expected.taxFreeAmount);
          expect(result.incomeTax.annually).toBeCloseTo(expectedTax, 2);
          expect(result.nationalInsurance.annually).toBeCloseTo(expectedNI, 2);
          expect(result.netPay.annually).toBeCloseTo(expected.netPayAnnual, 2);
        } else {
          expectPayrollForCashPay(result, 120000 - annualPension);
        }
        expect(screen.queryByRole('button', { name: /to Pension$/ })).not.toBeInTheDocument();
        expect(screen.queryByText('Tax Trap Alert')).not.toBeInTheDocument();
      },
    );
  });

  it.each([
    ['monthly', 112000 / 12, 12000, 1000, 12],
    ['hourly', 50, 4000, 1.93, 2080],
  ] as const)(
    '%s exact or rounded conversion is reflected after Calculate',
    async (payPeriod, salary, target, storedAmount, periodsPerYear) => {
      const user = userEvent.setup();
      useCalculatorStore
        .getState()
        .setInput({ salary, payPeriod, taxCode: '', taxYear: '2026-2027', hoursPerWeek: 40 });
      render(<CalculatorContainer />);
      await user.click(screen.getByTestId('calculate-button'));
      await user.click(
        await screen.findByRole('button', {
          name: `Add £${target.toLocaleString('en-GB')} to Pension`,
        }),
      );
      expect(useCalculatorStore.getState().input.pensionContribution).toBe(storedAmount);
      expect(useCalculatorStore.getState().results?.pensionContribution.annually).toBe(0);
      expect(useCalculatorStore.getState().previousYearResults).not.toBeNull();
      expect(useCalculatorStore.getState().whatIfResults).toBeNull();
      expect(screen.getByText(/added to your annual pension contribution/)).toHaveTextContent(
        'Calculate again',
      );
      expect(
        screen
          .getByText(/added to your annual pension contribution/)
          .textContent?.includes('Rounded up'),
      ).toBe(payPeriod === 'hourly');
      const annualPension = storedAmount * periodsPerYear;
      expect(annualPension).toBeGreaterThanOrEqual(target);
      expect(annualPension - target).toBeLessThan(0.01 * periodsPerYear);

      expect(screen.getByTestId('pension-input')).toHaveValue(
        storedAmount.toLocaleString('en-GB', {
          minimumFractionDigits: 2,
          maximumFractionDigits: 2,
        }),
      );
      await user.click(screen.getByTestId('calculate-button'));
      const result = useCalculatorStore.getState().results;
      if (!result) throw new Error('Calculate did not produce results');
      expectPayrollForCashPay(result, salary * periodsPerYear - annualPension);
      expect(screen.queryByText('Tax Trap Alert')).not.toBeInTheDocument();
    },
  );
});

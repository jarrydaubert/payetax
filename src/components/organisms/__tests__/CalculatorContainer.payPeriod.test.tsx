import { act, render, screen, waitFor, within } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { useCalculatorStore } from '@/store/calculatorStore';
import { CalculatorContainer } from '../CalculatorContainer';

describe('Submitted pay period presentation (mounted)', () => {
  const originalScrollIntoView = HTMLElement.prototype.scrollIntoView;

  beforeAll(() => {
    HTMLElement.prototype.scrollIntoView = jest.fn();
  });

  afterAll(() => {
    HTMLElement.prototype.scrollIntoView = originalScrollIntoView;
  });

  beforeEach(() => {
    localStorage.clear();
    useCalculatorStore.getState().reset();
  });

  it.each([
    ['annually', 'monthly'],
    ['monthly', 'monthly'],
    ['fourWeekly', 'fourWeekly'],
    ['fortnightly', 'fortnightly'],
    ['weekly', 'weekly'],
    ['daily', 'daily'],
    ['hourly', 'hourly'],
  ] as const)(
    'starts %s input in %s using engine period values',
    async (inputPeriod, displayed) => {
      const user = userEvent.setup();
      useCalculatorStore.getState().setInput({
        salary: inputPeriod === 'hourly' ? 23.45 : 1234.56,
        payPeriod: inputPeriod,
        hoursPerWeek: 32,
      });
      render(<CalculatorContainer />);
      await user.click(screen.getByTestId('calculate-button'));
      const results = useCalculatorStore.getState().results;
      if (!results) throw new Error('Calculate did not publish results');
      expect(screen.getByTestId('mobile-take-home')).toHaveTextContent(
        new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(
          results.netPay[displayed],
        ),
      );
      expect(screen.getByTestId('mobile-take-home-context')).toHaveTextContent(
        `${new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' }).format(results.netPay.annually)} per year`,
      );
    },
  );

  it('shows the submitted take-home amounts until Calculate or Reset', async () => {
    const user = userEvent.setup();
    useCalculatorStore.getState().setInput({
      salary: 3000,
      payPeriod: 'monthly',
      taxYear: '2026-2027',
      taxCode: '1257L',
      region: 'England',
      isMarried: false,
      niCategory: 'A',
      pensionContribution: 0,
      studentLoanPlans: 'none',
      hoursPerWeek: 40,
    });
    render(<CalculatorContainer />);
    await user.click(screen.getByTestId('calculate-button'));
    const snapshot = useCalculatorStore.getState();
    const selector = () => screen.getByRole('combobox', { name: 'Take-home pay period' });

    expect(
      screen.getByRole('region', { name: 'Tax calculation summary results' }),
    ).not.toContainElement(selector());
    const announcement = screen.getByTestId('mobile-take-home').parentElement;
    if (!announcement) throw new Error('Missing take-home announcement');
    expect(announcement).toHaveAttribute('aria-live', 'polite');
    expect(announcement).toHaveAttribute('aria-atomic', 'true');
    expect(announcement).not.toContainElement(selector());

    const expectTakeHome = (period: string, amount: string, context: string) => {
      expect(selector().textContent).toBe(period);
      expect(within(announcement).getByText(`${period} Take-Home`)).toBeInTheDocument();
      expect(screen.getByTestId('mobile-take-home').textContent).toBe(amount);
      expect(screen.getByTestId('mobile-take-home-context').textContent).toBe(context);
    };

    // HMRC Month 1: £3,000 − £1,048.26 free pay gives £1,951 whole-pound taxable pay.
    // PAYE at 20% is £390.20. Category A NI is (£3,000 − £1,048) × 8% = £156.16.
    const monthly = '£2,453.64';
    const yearly = '£29,443.68';
    const yearlyContext = `${yearly} per year`;
    expectTakeHome('Monthly', monthly, yearlyContext);

    act(() => selector().focus());
    await user.keyboard('{ArrowDown}{Home}{Enter}');
    expectTakeHome('Yearly', yearly, `${monthly} per month`);
    expect(useCalculatorStore.getState().results).toBe(snapshot.results);

    act(() => selector().focus());
    await user.keyboard('{ArrowDown}{End}{Enter}');
    // PayeTax displays the annual projection over 52 weeks at 40 hours per week.
    expectTakeHome('Hourly', '£14.16', yearlyContext);
    expect(useCalculatorStore.getState().results).toBe(snapshot.results);
    expect(useCalculatorStore.getState().previousYearResults).toBe(snapshot.previousYearResults);
    expect(useCalculatorStore.getState().inputRevision).toBe(snapshot.inputRevision);
    expect(useCalculatorStore.getState().input).toBe(snapshot.input);

    // A fresh Calculate reapplies the submitted period even without an input edit.
    await user.click(screen.getByTestId('calculate-button'));
    expectTakeHome('Monthly', monthly, yearlyContext);
    const recalculatedResults = useCalculatorStore.getState().results;
    expect(recalculatedResults).not.toBe(snapshot.results);

    const inputPeriod = screen.getByRole('combobox', { name: 'Pay period' });
    act(() => inputPeriod.focus());
    await user.keyboard('{ArrowDown}Fortnightly{Enter}');
    expect(inputPeriod).toHaveTextContent('Fortnightly');
    expectTakeHome('Monthly', monthly, yearlyContext);

    const salary = screen.getByTestId('salary-input');
    await user.click(salary);
    await user.clear(salary);
    await user.paste('400');
    await user.tab();
    expect(salary).toHaveValue('400.00');
    expectTakeHome('Monthly', monthly, yearlyContext);
    expect(useCalculatorStore.getState().results).toBe(recalculatedResults);

    await user.click(screen.getByTestId('calculate-button'));
    // £400 × 26 falls below both PAYE and employee NI thresholds.
    expectTakeHome('Fortnightly', '£400.00', '£10,400.00 per year');
    await user.click(screen.getByRole('button', { name: /Reset/ }));
    await waitFor(() => expect(screen.queryByTestId('mobile-take-home')).toBeNull());
    expect(
      screen.queryByRole('combobox', { name: 'Take-home pay period' }),
    ).not.toBeInTheDocument();
    expect(useCalculatorStore.getState().results).toBeNull();
  });
});

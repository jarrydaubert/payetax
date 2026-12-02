/**
 * @jest-environment node
 *
 * Boundary tests for the results-email orchestration layer: validated input
 * in, Brevo payload out. Network is mocked — no real email sends.
 */

import { type PayeEmailInput, PayeEmailInputSchema } from '@/lib/validation/emailValidation';
import salaryGuideFixtures from '@/test/payeVerificationFixtures/salary-guides-payroll-2026-27.json';
import { sendPayeResultsEmail } from '../outboundResultsDelivery';

const PAYE_INPUT: PayeEmailInput = {
  salary: 50000,
  payPeriod: 'annually',
  taxYear: '2026-2027',
  taxCode: '1257L',
  isScottish: false,
  isMarried: false,
  partnerGrossWage: 0,
  isBlind: false,
  reachedStatePensionAge: false,
  payNoNI: false,
  pensionContribution: 0,
  pensionContributionType: 'percentage',
  studentLoanPlans: 'none',
  niCategory: 'A',
  hoursPerWeek: 40,
  allowancesDeductions: 0,
};

describe('sendPayeResultsEmail', () => {
  const originalApiKey = process.env.BREVO_API_KEY;
  let fetchMock: jest.SpyInstance;

  beforeEach(() => {
    process.env.BREVO_API_KEY = 'test-api-key';
    fetchMock = jest.spyOn(global, 'fetch').mockResolvedValue(new Response('{}', { status: 201 }));
  });

  afterEach(() => {
    fetchMock.mockRestore();
    if (originalApiKey === undefined) {
      delete process.env.BREVO_API_KEY;
    } else {
      process.env.BREVO_API_KEY = originalApiKey;
    }
  });

  it('emails labelled annual and monthly PAYE deductions from the £40k fixture', async () => {
    const fixture = salaryGuideFixtures.scenarios.find(({ id }) => id === 'salary-guide-40k-base');
    if (!fixture) throw new Error('Missing salary-guide-40k-base fixture');

    const result = await sendPayeResultsEmail({
      email: 'user@example.com',
      input: PayeEmailInputSchema.parse({ ...fixture.input, allowancesDeductions: 0 }),
    });

    expect(result).toEqual({ ok: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    const { htmlContent, textContent } = JSON.parse(String(init.body)) as {
      htmlContent: string;
      textContent: string;
    };

    const breakdown = htmlContent.match(/<thead>[\s\S]*?<\/tbody>/)?.[0] ?? '';
    const [headers, ...rows] = [...breakdown.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/g)].map(
      ([, row]) =>
        [...row.matchAll(/<t([hd])\b[^>]*>([\s\S]*?)<\/t\1>/g)].map(([, , cell]) => cell.trim()),
    );
    expect(headers).toEqual(['Item', 'Annual', 'Monthly']);

    const lines = textContent.split(/\r?\n/).map((line) => line.replace(/ +/g, ' '));
    const currency = new Intl.NumberFormat('en-GB', { style: 'currency', currency: 'GBP' });
    const { expected } = fixture;
    const deductions = [
      ['Income tax', 'Income Tax', expected.incomeTaxAnnual, expected.incomeTaxMonthly],
      [
        'National Insurance',
        'National Insurance',
        expected.nationalInsuranceAnnual,
        expected.nationalInsuranceMonthly,
      ],
    ] as const;

    for (const [htmlLabel, textLabel, annual, monthly] of deductions) {
      if (annual === undefined || monthly === undefined) {
        throw new Error(`Missing ${textLabel} amounts in salary-guide-40k-base`);
      }
      const annualDeduction = currency.format(-annual);
      const monthlyDeduction = currency.format(-monthly);
      expect(rows.find(([label]) => label === htmlLabel)).toEqual([
        htmlLabel,
        annualDeduction,
        monthlyDeduction,
      ]);
      expect(lines.find((line) => line.startsWith(`${textLabel}:`))).toBe(
        `${textLabel}: ${annualDeduction} (${monthlyDeduction}/mo)`,
      );
    }
  });

  it.each([[undefined], [[{ type: 'rental', amount: 0, period: 'monthly' }]]] as const)(
    'recomputes and emails salary figures with additional income %j',
    async (incomeSources) => {
      const result = await sendPayeResultsEmail({
        email: 'user@example.com',
        input: { ...PAYE_INPUT, incomeSources: incomeSources ? [...incomeSources] : undefined },
      });

      expect(result).toEqual({ ok: true });
      expect(fetchMock).toHaveBeenCalledTimes(1);

      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const payload = JSON.parse(String(init.body));

      expect(payload.to).toEqual([{ email: 'user@example.com' }]);
      // Subject embeds the server-computed annual take-home, not client-supplied data.
      expect(payload.subject).toMatch(/^Your UK Tax Calculation - £[\d,]+(\.\d{2})? take-home$/);
      expect(payload.htmlContent).toContain('2026-27');
      for (const output of [payload.htmlContent, payload.textContent]) {
        expect(output).toMatch(/gross salary/i);
        expect(output).toContain('£50,000.00');
        expect(output).toContain('£4,166.67');
        expect(output).not.toMatch(
          /pension|salary sacrifice|relief at source|employer national insurance/i,
        );
      }
    },
  );

  it.each([
    ['net-pay', 'Net pay', '35,703.60'],
    ['salary-sacrifice', 'Salary sacrifice', '36,391.68'],
    [undefined, 'Salary sacrifice', '36,391.68'],
  ] as const)(
    'recomputes and labels %s pension in both email formats',
    async (pensionMethod, label, netPay) => {
      // England 2026/27 monthly Plan 5 comparison from pension-methods-2026-27.json.
      await sendPayeResultsEmail({
        email: 'user@example.com',
        input: {
          ...PAYE_INPUT,
          salary: 4500,
          payPeriod: 'monthly',
          pensionContribution: 10,
          pensionMethod,
          studentLoanPlans: ['plan5'],
        },
      });
      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const payload = JSON.parse(String(init.body));
      expect(payload.subject).toContain(netPay);
      expect(payload.htmlContent).toContain(`Pension (${label})`);
      expect(payload.textContent).toContain(`Pension (${label})`);
      expect(payload.htmlContent).toContain('Relief at source requires a separate calculation.');
      expect(payload.textContent).toContain('Relief at source requires a separate calculation.');
      for (const output of [payload.htmlContent, payload.textContent]) {
        if (pensionMethod === 'net-pay') {
          expect(output).toContain('Employee National Insurance uses pay before the contribution.');
          expect(output).not.toContain('Employer National Insurance savings');
        } else {
          expect(output).toContain('can also reduce employee National Insurance');
          expect(output).toContain(
            'This estimate excludes any employer National Insurance savings.',
          );
        }
        expect(output).toMatch(/reduces (cash pay used for|pay subject to) Income Tax/);
      }
    },
  );

  it.each(['net-pay', 'salary-sacrifice'] as const)(
    'emails primary job PAYE and combined cash with a %s pension',
    async (pensionMethod) => {
      await sendPayeResultsEmail({
        email: 'user@example.com',
        input: {
          ...PAYE_INPUT,
          salary: 1000,
          payPeriod: 'monthly',
          taxCode: 'K2500 M1',
          pensionContribution: 100,
          pensionContributionType: 'amount',
          pensionMethod,
          hoursPerWeek: 15,
          incomeSources: [{ type: 'rental', amount: 200, period: 'monthly' }],
        },
      });

      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const payload = JSON.parse(String(init.body));
      expect(payload.subject).toContain('£7,800');
      expect(payload.textContent).toMatch(/Primary Job PAYE:\s+-£5,400\.00\s+\(-£450\.00\/mo\)/);
      expect(payload.htmlContent).toMatch(
        /Primary job PAYE<\/td>\s*<td[^>]*>-£5,400\.00<\/td>\s*<td[^>]*>-£450\.00<\/td>/,
      );
      for (const output of [payload.htmlContent, payload.textContent]) {
        expect(output).toMatch(/combined gross income/i);
        expect(output).toContain('£14,400');
        expect(output).toMatch(/primary job PAYE/i);
        expect(output).toContain('£650');
        expect(output).toContain('We assume this code belongs to your primary job.');
        expect(output).toContain('including tax another payer may withhold.');
        expect(output).toContain('37.5% of combined gross income in estimated tax and NI');
      }
    },
  );

  it.each([
    ['BR M1', 'Primary job PAYE', '£2,400.00', '£200.00', '£33,600.00', '£2,800.00', '6.7%'],
    ['', 'Income tax', '£4,682.40', '£390.20', '£31,317.60', '£2,609.80', '13.0%'],
  ])(
    'emails matching combined gross, tax and cash for code "%s"',
    async (taxCode, taxLabel, annualTax, monthlyTax, annualCash, monthlyCash, share) => {
      // Independent monthly working is in mixed-br-m1-primary-paye and
      // mixed-blank-code-combined-projection. Annualise by 12 and divide the
      // tax plus zero employee NI by £36,000 combined gross for the share.
      await sendPayeResultsEmail({
        email: 'user@example.com',
        input: {
          ...PAYE_INPUT,
          salary: 1000,
          payPeriod: 'monthly',
          taxCode,
          incomeSources: [{ type: 'rental', amount: 2000, period: 'monthly' }],
        },
      });

      expect(fetchMock).toHaveBeenCalledTimes(1);
      const [, init] = fetchMock.mock.calls[0] as [string, RequestInit];
      const payload = JSON.parse(String(init.body));
      expect(payload.subject).toContain(annualCash);
      expect(payload.textContent).toMatch(
        /Combined Gross Income:\s+£36,000\.00\s+\(£3,000\.00\/mo\)/,
      );
      expect(payload.htmlContent).toMatch(
        /Combined gross income<\/td>\s*<td[^>]*>£36,000\.00<\/td>\s*<td[^>]*>£3,000\.00<\/td>/,
      );
      for (const output of [payload.htmlContent, payload.textContent]) {
        expect(output.toLowerCase()).toContain(taxLabel.toLowerCase());
        expect(output).toContain(`-${annualTax}`);
        expect(output).toContain(`-${monthlyTax}`);
        expect(output).toContain(annualCash);
        expect(output).toContain(monthlyCash);
        expect(output).toContain(share);
        if (taxCode) {
          expect(output).toContain('We assume this code belongs to your primary job.');
          expect(output).toContain('including tax another payer may withhold.');
        } else {
          expect(output).toContain('No code was supplied');
          expect(output).toContain('using the income you entered');
          expect(output).not.toMatch(/primary job PAYE/i);
        }
      }
    },
  );

  it('rejects unaffordable net-pay deductions before reaching the provider', async () => {
    const result = await sendPayeResultsEmail({
      email: 'user@example.com',
      input: {
        ...PAYE_INPUT,
        salary: 2000,
        payPeriod: 'monthly',
        pensionContribution: 100,
        pensionMethod: 'net-pay',
      },
    });
    expect(result).toMatchObject({ ok: false, reason: 'invalid_pension' });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it('propagates not_configured when the email provider is unconfigured', async () => {
    delete process.env.BREVO_API_KEY;
    const consoleErrorMock = jest.spyOn(console, 'error').mockImplementation(() => {});

    const result = await sendPayeResultsEmail({ email: 'user@example.com', input: PAYE_INPUT });

    expect(result).toEqual({ ok: false, reason: 'not_configured' });
    expect(fetchMock).not.toHaveBeenCalled();
    consoleErrorMock.mockRestore();
  });
});

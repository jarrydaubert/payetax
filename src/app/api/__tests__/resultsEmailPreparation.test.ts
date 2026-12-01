/** @jest-environment node */

import * as Sentry from '@sentry/nextjs';
import { NextRequest } from 'next/server';
import { POST as postDirectorResults } from '@/app/api/send-director-results/route';
import { POST as postPayeResults } from '@/app/api/send-results/route';
import { generateDirectorEmailText } from '@/lib/email/directorResultsEmail';
import { sendOutboundEmail } from '@/lib/email/emailDelivery';
import { generatePayeEmailText } from '@/lib/email/payeResultsEmail';
import { calculateStrategyComparison } from '@/lib/tax/strategyComparison';
import { calculateTax } from '@/lib/taxCalculator';

jest.mock('@sentry/nextjs', () => ({
  captureMessage: jest.fn(),
  flush: jest.fn().mockResolvedValue(true),
}));
jest.mock('@/lib/rateLimit', () => ({
  checkRateLimitWithPolicy: jest.fn().mockResolvedValue({ allowed: true, reason: 'allowed' }),
}));
jest.mock('@/lib/email/emailDelivery', () => ({ sendOutboundEmail: jest.fn() }));
jest.mock('@/lib/email/directorResultsEmail', () => ({
  ...jest.requireActual('@/lib/email/directorResultsEmail'),
  generateDirectorEmailText: jest.fn(
    jest.requireActual('@/lib/email/directorResultsEmail').generateDirectorEmailText,
  ),
}));
jest.mock('@/lib/email/payeResultsEmail', () => ({
  ...jest.requireActual('@/lib/email/payeResultsEmail'),
  generatePayeEmailText: jest.fn(
    jest.requireActual('@/lib/email/payeResultsEmail').generatePayeEmailText,
  ),
}));
jest.mock('@/lib/tax/strategyComparison', () => ({
  ...jest.requireActual('@/lib/tax/strategyComparison'),
  calculateStrategyComparison: jest.fn(
    jest.requireActual('@/lib/tax/strategyComparison').calculateStrategyComparison,
  ),
}));
jest.mock('@/lib/taxCalculator', () => ({
  ...jest.requireActual('@/lib/taxCalculator'),
  calculateTax: jest.fn(jest.requireActual('@/lib/taxCalculator').calculateTax),
}));

const taxYear = '2026-2027';
const payeInput = {
  salary: 50000,
  payPeriod: 'annually',
  taxYear,
  taxCode: '1257L',
  isScottish: false,
  isMarried: false,
  partnerGrossWage: 0,
  isBlind: false,
  payNoNI: false,
  pensionContribution: 0,
  pensionContributionType: 'percentage',
  studentLoanPlans: 'none',
  niCategory: 'A',
  hoursPerWeek: 40,
  allowancesDeductions: 0,
};
const directorInput = { region: 'rUK', revenue: 100000, expenses: 20000, includesVat: false };

it.each([
  ['send-results', 'calculation', postPayeResults, { input: payeInput }, jest.mocked(calculateTax)],
  [
    'send-results',
    'template',
    postPayeResults,
    { input: payeInput },
    jest.mocked(generatePayeEmailText),
  ],
  [
    'send-director-results',
    'calculation',
    postDirectorResults,
    { input: directorInput, taxYear },
    jest.mocked(calculateStrategyComparison),
  ],
  [
    'send-director-results',
    'template',
    postDirectorResults,
    { input: directorInput, taxYear },
    jest.mocked(generateDirectorEmailText),
  ],
] as const)(
  '/api/%s handles a %s failure before delivery',
  async (operation, _stage, post, request, prepare) => {
    const failure = new Error('Synthetic internal error with request data');
    prepare.mockImplementationOnce(() => {
      throw failure;
    });

    const route = `/api/${operation}`;
    const response = await post(
      new NextRequest(`https://payetax.co.uk${route}`, {
        method: 'POST',
        headers: { 'content-type': 'application/json', origin: 'https://payetax.co.uk' },
        body: JSON.stringify({ email: 'audit@example.com', ...request }),
      }),
    );

    expect(prepare.mock.results).toStrictEqual([{ type: 'throw', value: failure }]);
    expect(response.status).toBe(500);
    expect(await response.json()).toStrictEqual({ error: 'Failed to send email' });
    expect(sendOutboundEmail).not.toHaveBeenCalled();

    const reason = 'email_unexpected_error';
    expect(jest.mocked(Sentry.captureMessage).mock.calls).toStrictEqual([
      [
        `Operational failure: ${reason}`,
        {
          level: 'error',
          tags: { error_type: 'operational_failure', operation, route, reason, status_code: '500' },
          contexts: { operationalFailure: { operation, route, reason, statusCode: 500 } },
          fingerprint: ['operational-failure', operation, reason],
        },
      ],
    ]);
  },
);

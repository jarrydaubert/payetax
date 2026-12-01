import { RESULTS_EMAIL_FROM } from '@/constants/contact';
import type { PayPeriod, TaxYear } from '@/constants/taxRates';
import { projectDirectorFinancials } from '@/lib/directorFinancialPresentation';
import {
  generateDirectorEmailHtml,
  generateDirectorEmailText,
} from '@/lib/email/directorResultsEmail';
import {
  type OutboundEmailMessage,
  type SendOutboundEmailResult,
  sendOutboundEmail,
} from '@/lib/email/emailDelivery';
import { generatePayeEmailHtml, generatePayeEmailText } from '@/lib/email/payeResultsEmail';
import { getPayePensionInputIssue, resolveTaxYear } from '@/lib/tax';
import { calculateStrategyComparison } from '@/lib/tax/strategyComparison';
import { calculateTax } from '@/lib/taxCalculator';
import type { TaxCalculationInput } from '@/lib/types/calculator';
import { formatCurrency } from '@/lib/utils';
import type { DirectorEmailInput, PayeEmailInput } from '@/lib/validation/emailValidation';

export type OutboundResultsDeliveryResult = SendOutboundEmailResult;

export function sendPayeResultsEmail(args: {
  email: string;
  input: PayeEmailInput;
}): Promise<
  OutboundResultsDeliveryResult | { ok: false; reason: 'invalid_pension'; message: string }
> {
  let message: OutboundEmailMessage;
  try {
    const calculationInput: TaxCalculationInput = {
      ...args.input,
      payPeriod: args.input.payPeriod as PayPeriod,
      taxYear: args.input.taxYear as TaxYear,
      incomeSources: args.input.incomeSources?.map((source, index) => ({
        id: source.id ?? `email-source-${index}`,
        label: source.label,
        type: source.type,
        amount: source.amount,
        period: source.period as PayPeriod,
      })),
    };

    const results = calculateTax(calculationInput);
    const pensionIssue = getPayePensionInputIssue(calculationInput, results);
    if (pensionIssue) {
      return Promise.resolve({ ok: false, reason: 'invalid_pension', message: pensionIssue });
    }

    message = {
      from: process.env.BREVO_FROM_EMAIL || RESULTS_EMAIL_FROM,
      to: args.email,
      subject: `Your UK Tax Calculation - ${formatCurrency(results.netPay.annually)} take-home`,
      html: generatePayeEmailHtml(results),
      text: generatePayeEmailText(results),
    };
  } catch {
    return Promise.resolve({ ok: false, reason: 'unexpected_error' });
  }

  return sendOutboundEmail(message, 'send-results');
}

export function sendDirectorResultsEmail(args: {
  email: string;
  input: DirectorEmailInput;
  taxYear?: string;
}): Promise<OutboundResultsDeliveryResult> {
  let message: OutboundEmailMessage;
  try {
    const normalizedTaxYear = resolveTaxYear(args.taxYear);
    const comparison = calculateStrategyComparison(args.input, normalizedTaxYear);
    const recommendedStrategy = comparison.strategies[comparison.recommended];
    const report = {
      strategyName: recommendedStrategy.name,
      financials: projectDirectorFinancials(comparison.grossProfit, recommendedStrategy),
      savingsVsAllSalary: comparison.savingsVsAllSalary,
      taxYear: args.taxYear,
    };

    message = {
      from: process.env.BREVO_FROM_EMAIL || RESULTS_EMAIL_FROM,
      to: args.email,
      subject: `Director Tax Strategy Report - ${formatCurrency(recommendedStrategy.takeHome)} Take-Home`,
      html: generateDirectorEmailHtml(report),
      text: generateDirectorEmailText(report),
    };
  } catch {
    return Promise.resolve({ ok: false, reason: 'unexpected_error' });
  }

  return sendOutboundEmail(message, 'send-director-results');
}

/**
 * Typed loader for the JSON-driven PAYE verification suite.
 *
 * The JSON fixtures in `src/test/payeVerificationFixtures/` hold hand-derived
 * expected values sourced from official HMRC / Scottish Government / legislation
 * references. They intentionally live apart from the generic runner
 * (`src/lib/__tests__/taxCalculator.verification.test.ts`) so scenarios can be
 * added or corrected without touching test logic.
 *
 * Expected values MUST be derived from the official sources by hand (or an
 * independent implementation) — never from `calculateTax` output, otherwise the
 * suite would only prove the engine agrees with itself.
 */

import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import type { PensionMethod, TaxCalculationInput } from '@/lib/types/calculator';

/** Official source metadata for one fixture suite. */
export interface FixtureSource {
  /** Publishing authority, e.g. "HMRC", "Scottish Government", "UK legislation". */
  authority: string;
  /** Official URLs the expected values were verified against. */
  urls: string[];
  /**
   * Tax year the scenarios target, e.g. "2026-2027". Multi-year suites may use
   * a span like "2023-2027"; each scenario's input.taxYear is the operative value.
   */
  taxYear: string;
  /** ISO date (YYYY-MM-DD) the sources were last checked. */
  verifiedOn: string;
}

/** Exact-value assertions in pounds for the named output period. */
export interface FixtureExpected {
  taxFreeAmount?: number;
  taxableIncomeAnnual?: number;
  incomeTaxAnnual?: number;
  incomeTaxMonthly?: number;
  nationalInsuranceAnnual?: number;
  nationalInsuranceMonthly?: number;
  studentLoanAnnual?: number;
  studentLoanMonthly?: number;
  pensionMethod?: PensionMethod;
  pensionShortfall?: boolean;
  pensionContributionAnnual?: number;
  pensionContributionMonthly?: number;
  netPayAnnual?: number;
  netPayMonthly?: number;
  /** Ordered list of band rates expected in the result breakdown. */
  taxBandRates?: number[];
}

// Add a matching assertion in taxCalculator.verification.test.ts for each new key.
const EXPECTED_FIELDS = {
  taxFreeAmount: true,
  taxableIncomeAnnual: true,
  incomeTaxAnnual: true,
  incomeTaxMonthly: true,
  nationalInsuranceAnnual: true,
  nationalInsuranceMonthly: true,
  studentLoanAnnual: true,
  studentLoanMonthly: true,
  pensionMethod: true,
  pensionShortfall: true,
  pensionContributionAnnual: true,
  pensionContributionMonthly: true,
  netPayAnnual: true,
  netPayMonthly: true,
  taxBandRates: true,
} satisfies Record<keyof FixtureExpected, true>;

/** Named invariant assertions the runner knows how to check. */
export type FixtureInvariant =
  | 'employee-ni-is-zero'
  | 'employer-ni-is-positive'
  | 'income-tax-within-overriding-limit'
  | 'tax-free-amount-is-standard-personal-allowance';

/** Expected `decodeTaxCode` behaviour for the scenario's tax code. */
export interface FixtureDecoderExpectation {
  isValid: boolean;
  /** Expected amount displayed by the decoder (null for flat-rate codes). */
  amount: number | null;
  /** Case-insensitive substring the decoder meaning must contain. */
  meaningIncludes: string;
}

export interface VerificationScenario {
  /** Stable unique ID, e.g. "scot-sd0-30k". */
  id: string;
  description: string;
  /** Complete calculator input (JSON cannot express undefined — omit optionals). */
  input: TaxCalculationInput;
  expected?: FixtureExpected;
  /**
   * Direct annual-threshold illustration used in explanatory copy. This is
   * deliberately separate from PAYE output, which is calculated by pay period.
   */
  annualIllustration?: {
    incomeTax: number;
    nationalInsurance: number;
    netPay: number;
  };
  /** Independently derived annual-threshold rows used in a published table. */
  annualIllustrationRows?: Array<{
    income: number;
    personalAllowance: number;
    incomeTax: number;
    nationalInsurance: number;
    netPay: number;
  }>;
  invariants?: FixtureInvariant[];
  decoder?: FixtureDecoderExpectation;
}

export interface VerificationSuite {
  suite: string;
  source: FixtureSource;
  /** Absolute tolerance for monetary comparisons, in pence. */
  tolerancePence: number;
  scenarios: VerificationScenario[];
}

export const KNOWN_INVARIANTS: readonly FixtureInvariant[] = [
  'employee-ni-is-zero',
  'employer-ni-is-positive',
  'income-tax-within-overriding-limit',
  'tax-free-amount-is-standard-personal-allowance',
];

function assertSuiteShape(fileName: string, raw: unknown): VerificationSuite {
  const suite = raw as VerificationSuite;
  const fail = (message: string): never => {
    throw new Error(`Invalid verification fixture ${fileName}: ${message}`);
  };

  if (typeof suite?.suite !== 'string' || suite.suite.length === 0) fail('missing "suite" name');
  if (!Number.isFinite(suite.tolerancePence) || suite.tolerancePence < 0) {
    fail('"tolerancePence" must be a finite non-negative number');
  }
  const { authority, urls, taxYear, verifiedOn } = suite.source ?? {};
  if (typeof authority !== 'string' || authority.length === 0) fail('source.authority missing');
  if (!Array.isArray(urls) || urls.length === 0) fail('source.urls must be a non-empty array');
  if (!/^\d{4}-\d{4}$/.test(taxYear ?? '')) fail('source.taxYear must look like "2026-2027"');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(verifiedOn ?? '')) fail('source.verifiedOn must be YYYY-MM-DD');
  if (!Array.isArray(suite.scenarios) || suite.scenarios.length === 0) {
    fail('scenarios must be a non-empty array');
  }

  const seenIds = new Set<string>();
  for (const scenario of suite.scenarios) {
    if (typeof scenario.id !== 'string' || scenario.id.length === 0) fail('scenario missing id');
    if (seenIds.has(scenario.id)) fail(`duplicate scenario id "${scenario.id}"`);
    seenIds.add(scenario.id);
    if (typeof scenario.description !== 'string' || scenario.description.length === 0) {
      fail(`scenario "${scenario.id}" missing description`);
    }
    if (typeof scenario.input?.salary !== 'number' || typeof scenario.input?.taxCode !== 'string') {
      fail(`scenario "${scenario.id}" has incomplete calculator input`);
    }
    const { expected } = scenario;
    if (
      expected !== undefined &&
      (expected === null || typeof expected !== 'object' || Array.isArray(expected))
    ) {
      fail(`scenario "${scenario.id}" expected must be an object`);
    }
    const expectedEntries = Object.entries(expected ?? {});
    if (expectedEntries.length === 0 && !scenario.invariants?.length && !scenario.decoder) {
      fail(`scenario "${scenario.id}" asserts nothing`);
    }
    for (const [field, value] of expectedEntries) {
      if (!Object.hasOwn(EXPECTED_FIELDS, field)) {
        fail(`scenario "${scenario.id}" expected.${field} is an unknown field`);
      }
      if (field === 'pensionMethod' || field === 'pensionShortfall') continue;
      const valid =
        field === 'taxBandRates'
          ? Array.isArray(value) && value.every(Number.isFinite)
          : Number.isFinite(value);
      if (!valid) {
        const format = field === 'taxBandRates' ? 'an array of finite numbers' : 'a finite number';
        fail(`scenario "${scenario.id}" expected.${field} must be ${format}`);
      }
    }
    if (
      scenario.decoder &&
      (typeof scenario.decoder.isValid !== 'boolean' ||
        typeof scenario.decoder.meaningIncludes !== 'string')
    ) {
      fail(`scenario "${scenario.id}" has an incomplete decoder expectation`);
    }
    if (
      scenario.decoder &&
      scenario.decoder.amount !== null &&
      !Number.isFinite(scenario.decoder.amount)
    ) {
      fail(`scenario "${scenario.id}" decoder.amount must be null or a finite number`);
    }
    for (const invariant of scenario.invariants ?? []) {
      if (!KNOWN_INVARIANTS.includes(invariant)) {
        fail(`scenario "${scenario.id}" uses unknown invariant "${invariant}"`);
      }
    }
  }

  return suite;
}

export const VERIFICATION_FIXTURES_DIR = join(__dirname, 'payeVerificationFixtures');

/** Load and structurally validate every fixture suite in a directory. */
export function loadVerificationSuites(
  dir: string = VERIFICATION_FIXTURES_DIR,
): VerificationSuite[] {
  const files = readdirSync(dir)
    .filter((name) => name.endsWith('.json'))
    .sort();

  if (files.length === 0) {
    throw new Error(`No verification fixtures found in ${dir}`);
  }

  const suites = files.map((name) =>
    assertSuiteShape(name, JSON.parse(readFileSync(join(dir, name), 'utf8'))),
  );

  const scenarioOwners = new Map<string, string>();
  for (const suite of suites) {
    for (const scenario of suite.scenarios) {
      const existingSuite = scenarioOwners.get(scenario.id);
      if (existingSuite) {
        throw new Error(
          `Invalid verification fixtures: duplicate scenario id "${scenario.id}" in "${existingSuite}" and "${suite.suite}"`,
        );
      }
      scenarioOwners.set(scenario.id, suite.suite);
    }
  }

  return suites;
}

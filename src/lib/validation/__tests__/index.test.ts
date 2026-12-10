import * as validation from '../index';

describe('validation barrel exports', () => {
  it('re-exports core schemas and helpers', () => {
    expect(validation.RegionSchema).toBeDefined();
    expect(validation.TaxYearSchema).toBeDefined();

    const taxYearResult = validation.validateTaxYear('2025-2026');
    expect(taxYearResult.success).toBe(true);
  });
});

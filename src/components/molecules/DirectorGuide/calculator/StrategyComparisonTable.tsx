// biome-ignore-all lint/a11y/noRedundantRoles: Preserve table semantics in WebKit when narrow rows change CSS display.
'use client';

import { type ReactNode, useId } from 'react';
import { projectDirectorFinancials } from '@/lib/directorFinancialPresentation';
import { roundToPence, type SalaryScenarioResult } from '@/lib/tax';
import { cn, formatCurrency } from '@/lib/utils';
import { useSubmittedDirectorForm } from '@/store/directorGuideStore';
import { useActiveDirectorScenario } from './useActiveDirectorScenario';

const optionKeys = ['optimalMix', 'allSalary', 'allDividends'] as const;

const cellClass =
  'flex min-w-0 items-baseline justify-between gap-3 px-3 py-0.5 text-sm lg:table-cell lg:py-2 lg:text-right';

function ComparisonCell({ label, children }: { label: string; children: ReactNode }) {
  return (
    <td role='cell' className={cellClass}>
      <span aria-hidden='true' className='min-w-0 text-muted-foreground lg:hidden'>
        {label}
      </span>
      <span className='min-w-0 font-mono break-words tabular-nums'>{children}</span>
    </td>
  );
}

function difference(value: number) {
  const rounded = roundToPence(value);
  return rounded > 0 ? `+${formatCurrency(rounded)}` : formatCurrency(rounded);
}

interface ComparisonOption {
  id: string;
  label: string;
  scenario: SalaryScenarioResult;
  shown?: boolean;
  belowMinimumSalary?: boolean;
}

export function StrategyComparisonTable({ onEditCurrentPay }: { onEditCurrentPay?: () => void }) {
  const { comparison, activeScenario, activeScenarioName, selectedStrategy, exploration } =
    useActiveDirectorScenario();
  const formData = useSubmittedDirectorForm();
  const notesId = useId();
  if (!(formData && comparison) || comparison.grossProfit <= 0) return null;

  const minimumSalary = roundToPence(formData.minimumSalaryRequirement ?? 0);
  const yourSetup = comparison.strategies.yourSetup;
  const objective = exploration?.objective ?? 'maximizeTakeHome';
  const minimizeNI = objective === 'minimizeNI';
  const referenceKey = exploration
    ? exploration.objectiveReference
    : minimumSalary > 0 && selectedStrategy
      ? selectedStrategy
      : comparison.recommended;
  const reference = referenceKey ? comparison.strategies[referenceKey] : null;
  const customSalary = exploration?.customSalaryScenario;
  const rows: ComparisonOption[] = optionKeys.map((key) => ({
    id: key,
    label: comparison.strategies[key].name,
    scenario: comparison.strategies[key],
    shown: !customSalary && selectedStrategy === key,
    belowMinimumSalary: comparison.strategies[key].salary < minimumSalary,
  }));
  if (customSalary && activeScenario) {
    rows.unshift({
      id: 'custom',
      label: activeScenarioName ?? 'Custom salary',
      scenario: activeScenario,
      shown: true,
    });
  }
  if (yourSetup) {
    rows.push({
      id: 'currentPay',
      label: 'Your current pay',
      scenario: yourSetup,
      belowMinimumSalary: yourSetup.salary < minimumSalary,
    });
  }

  const measures = rows.map((option) => ({
    ...option,
    ...projectDirectorFinancials(comparison.grossProfit, option.scenario),
  }));
  const referenceFinancials =
    reference && projectDirectorFinancials(comparison.grossProfit, reference);
  const showProfit = Boolean(yourSetup) || measures.some((option) => option.companyBalance !== 0);
  const differenceLabel = 'Take-home difference';

  return (
    <div className='space-y-2'>
      <div className='flex flex-wrap items-baseline justify-between gap-x-4'>
        <h3 className='text-lg font-semibold'>
          {formData.mode === 'monthly' ? 'Compare projected annual pay' : 'Compare annual pay'}
        </h3>
        {onEditCurrentPay && (
          <button
            type='button'
            className='min-h-11 text-left text-sm font-medium text-primary underline underline-offset-4'
            onClick={onEditCurrentPay}
          >
            {yourSetup ? 'Edit current pay' : 'Compare my current pay'}
          </button>
        )}
      </div>
      <p className='text-sm text-muted-foreground'>
        Salary and dividends are full-year estimates calculated without adjusting for amounts
        already paid.{' '}
        {formData.mode === 'monthly' && 'The monthly draw also depends on available cash. '}
        {minimizeNI && 'Comparison objective: lowest total NI. '}
        {exploration?.profitWhatIfPercent
          ? 'The options use the submitted simulated profit. '
          : null}
        {reference
          ? `${differenceLabel} is shown against ${reference.name}.`
          : 'No strategy meets your minimum salary for this objective comparison.'}
      </p>

      <table
        aria-label='Full-year pay options'
        role='table'
        className='block w-full border-collapse border-y border-border bg-card lg:table'
      >
        <thead role='rowgroup' className='max-lg:sr-only'>
          <tr role='row' className='border-b border-border text-sm text-muted-foreground'>
            <th role='columnheader' scope='col' className='px-3 py-2 text-left'>
              Option
            </th>
            <th role='columnheader' scope='col' className='px-3 py-2 text-right'>
              Take-home
            </th>
            <th role='columnheader' scope='col' className='px-3 py-2 text-right'>
              {differenceLabel}
            </th>
            {showProfit && (
              <th role='columnheader' scope='col' className='px-3 py-2 text-right'>
                Period profit retained
              </th>
            )}
            <th role='columnheader' scope='col' className='px-3 py-2 text-right'>
              Salary
            </th>
            <th role='columnheader' scope='col' className='px-3 py-2 text-right'>
              Dividends
            </th>
          </tr>
        </thead>
        <tbody role='rowgroup' className='block divide-y divide-border lg:table-row-group'>
          {measures.map(({ id, label, scenario, shown, belowMinimumSalary, companyBalance }) => {
            const currentPay = id === 'currentPay';
            const exceedsProfit = currentPay && yourSetup?.exceedsProfit;
            const noteId = belowMinimumSalary || exceedsProfit ? `${notesId}-${id}` : undefined;
            const delta = reference ? scenario.takeHome - reference.takeHome : null;
            return (
              <tr
                role='row'
                key={id}
                className={cn('block py-2 lg:table-row', shown && 'bg-primary/5')}
              >
                <th
                  role='rowheader'
                  scope='row'
                  aria-label={shown ? `${label}, shown` : label}
                  aria-describedby={noteId}
                  className='block px-3 py-1.5 text-left text-sm lg:table-cell'
                >
                  {label}
                  {shown && <span className='ml-2 text-xs font-normal text-primary'>Shown</span>}
                  {noteId && (
                    <span id={noteId}>
                      {belowMinimumSalary && (
                        <span className='block text-xs font-normal text-muted-foreground'>
                          {shown
                            ? 'Below your minimum salary.'
                            : 'Comparison only. Below your minimum salary.'}
                        </span>
                      )}
                      {exceedsProfit && (
                        <span className='block text-xs font-normal text-destructive'>
                          Check company funding. Salary, dividends and company taxes exceed
                          available profit by {formatCurrency(yourSetup.companyShortfall)}. Check
                          any director’s loan balance with your accountant.
                        </span>
                      )}
                    </span>
                  )}
                </th>
                <ComparisonCell label='Take-home'>
                  <strong>{formatCurrency(scenario.takeHome)}</strong>
                </ComparisonCell>
                <ComparisonCell label={differenceLabel}>
                  {id === referenceKey ? 'Reference' : delta === null ? '—' : difference(delta)}
                </ComparisonCell>
                {showProfit && (
                  <ComparisonCell label='Period profit retained'>
                    {companyBalance < 0 ? '—' : formatCurrency(companyBalance)}
                  </ComparisonCell>
                )}
                <ComparisonCell label='Salary'>
                  {formatCurrency(scenario.salary)}
                  {currentPay && formData.yourSetupSalary === undefined && ' (left blank)'}
                </ComparisonCell>
                <ComparisonCell label='Dividends'>
                  {formatCurrency(scenario.dividends)}
                  {currentPay && formData.yourSetupDividends === undefined && ' (left blank)'}
                </ComparisonCell>
              </tr>
            );
          })}
        </tbody>
      </table>
      {showProfit && (
        <p className='text-sm text-muted-foreground'>
          Take-home is personal. Period profit retained is a company estimate. Check bank cash and
          the relevant accounts before paying dividends.
        </p>
      )}
      <details className='border-b border-border'>
        <summary className='min-h-11 cursor-pointer py-2.5 text-sm font-medium text-primary'>
          Tax and National Insurance by option
        </summary>
        <ul className='grid gap-3 pb-3 sm:grid-cols-2'>
          {measures.map(({ id, label, scenario, totalTax, totalNI, companyBalance }) => (
            <li key={id} className='space-y-1 text-sm'>
              <p className='font-semibold'>{label}</p>
              <p>
                Total tax {formatCurrency(totalTax)} · Total NI {formatCurrency(totalNI)}
              </p>
              <p>Tax and NI combined {formatCurrency(totalTax + totalNI)}</p>
              {referenceFinancials && (
                <p className='text-muted-foreground'>
                  {minimizeNI
                    ? `NI difference ${difference(totalNI - referenceFinancials.totalNI)}`
                    : `Tax difference ${difference(totalTax - referenceFinancials.totalTax)}`}{' '}
                  vs {reference?.name}
                </p>
              )}
              {scenario.studentLoan > 0 && (
                <p>Scenario student loan {formatCurrency(scenario.studentLoan)}</p>
              )}
              {companyBalance < 0 && (
                <p>Deficit against period profit {formatCurrency(-companyBalance)}</p>
              )}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

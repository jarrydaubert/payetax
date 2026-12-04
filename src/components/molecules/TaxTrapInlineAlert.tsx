/**
 * Tax Trap Inline Alert Component
 *
 * Explains the Personal Allowance taper and offers the pension suggestion
 * below the results table. The dismissal preference is saved to localStorage.
 */
'use client';

import { AlertTriangle, ArrowRight, X } from 'lucide-react';
import { useEffect, useState } from 'react';
import { Alert, AlertDescription, AlertTitle } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { cn, formatCurrency } from '@/lib/utils';

interface TaxTrapInlineAlertProps {
  /** Adjusted net income threshold above which the standard Personal Allowance tapers */
  taperThreshold: number;
  /** Additional annual pension contribution amount */
  suggestedPension: number;
  /** Callback when user clicks optimize button - receives the suggested pension amount */
  onApplyPension?: (amount: number) => void;
}

/**
 * Compact single-line tax trap alert using shadcn Alert component
 * Highlights the user's situation and provides quick optimization action
 * Dismissible - preference saved to localStorage
 */
export function TaxTrapInlineAlert({
  taperThreshold,
  suggestedPension,
  onApplyPension,
}: TaxTrapInlineAlertProps) {
  const [isDismissed, setIsDismissed] = useState(false);

  // Check localStorage on mount
  useEffect(() => {
    try {
      const dismissed = localStorage.getItem('taxTrapAlertDismissed');
      if (dismissed === 'true') {
        setIsDismissed(true);
      }
    } catch (error) {
      // localStorage might not be available (SSR, private browsing)
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[TaxTrapInlineAlert] localStorage unavailable:', error);
      }
    }
  }, []);

  const handleApplyPension = () => {
    if (onApplyPension) {
      onApplyPension(suggestedPension);
    }
  };

  const handleDismiss = () => {
    try {
      localStorage.setItem('taxTrapAlertDismissed', 'true');
      setIsDismissed(true);
    } catch (error) {
      if (process.env.NODE_ENV !== 'production') {
        console.warn('[TaxTrapInlineAlert] Failed to save dismissal:', error);
      }
      setIsDismissed(true); // Still dismiss in UI even if localStorage fails
    }
  };

  // Don't render if dismissed
  if (isDismissed) {
    return null;
  }

  return (
    <Alert variant='warning' className='relative border-2'>
      <AlertTriangle className={'size-5'} aria-hidden='true' />

      {/* Close button */}
      <button
        type='button'
        onClick={handleDismiss}
        className={cn(
          'absolute top-3 right-3 rounded-md text-muted-foreground transition-colors hover:bg-muted hover:text-foreground focus:ring-2 focus:ring-primary focus:ring-offset-2 focus:outline-none',
          'p-2',
        )}
        aria-label='Dismiss tax trap alert'
      >
        <X className={'size-4'} aria-hidden='true' />
      </button>

      <div
        className={cn('flex flex-col pr-8 sm:flex-row sm:items-center sm:justify-between', 'gap-3')}
      >
        <div className='flex-1'>
          <AlertTitle>Tax Trap Alert</AlertTitle>
          <AlertDescription>
            The standard Personal Allowance gradually falls as adjusted net income rises above{' '}
            {formatCurrency(taperThreshold, 0)}. This can increase your Income Tax. Your PAYE tax
            code may use a different allowance.
            {onApplyPension && (
              <span className={cn('block', 'mt-1')}>
                Add {formatCurrency(suggestedPension, 0)} to your pension each year to avoid this
                trap? This updates your pension input; Calculate again to update your results.
              </span>
            )}
          </AlertDescription>
        </div>

        {/* Apply Pension Button */}
        {onApplyPension && (
          <Button
            onClick={handleApplyPension}
            size='sm'
            className={cn(
              'w-full border border-warning/40 bg-card whitespace-nowrap text-warning shadow-none hover:bg-warning/10 hover:text-warning sm:w-auto',
              'gap-2',
            )}
          >
            Add {formatCurrency(suggestedPension, 0)} to Pension
            <ArrowRight className={'size-4'} aria-hidden='true' />
          </Button>
        )}
      </div>
    </Alert>
  );
}

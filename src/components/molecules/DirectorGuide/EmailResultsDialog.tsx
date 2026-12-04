/**
 * Email Results Dialog - Send director tax strategy report to user's inbox
 *
 * Security/Privacy notes:
 * - Email sent via Brevo API (third-party provider subject to their privacy policy)
 * - No results stored on our servers after email is sent
 * - Rate limited server-side (5 emails/min per client)
 */
'use client';

import { Mail, RotateCcw } from 'lucide-react';
import Link from 'next/link';
import {
  type FormEvent,
  type RefObject,
  useEffect,
  useId,
  useLayoutEffect,
  useRef,
  useState,
} from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { CURRENT_TAX_YEAR } from '@/constants/taxRates';
import { trackEmailOpened, trackEmailSent } from '@/lib/directorGuideAnalytics';
import type { StrategyComparison } from '@/lib/tax/strategyComparison';
import type { DirectorEmailInput } from '@/lib/validation/emailValidation';
import { useDirectorGuideStore } from '@/store/directorGuideStore';

const TAX_YEAR = CURRENT_TAX_YEAR;

const REQUEST_FAILURE_MESSAGE = 'Could not send the email request. Try again.';

interface RequestError {
  message: string;
  field?: 'email';
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value);
}

function readValidationError(body: unknown): RequestError | null {
  if (!(isRecord(body) && isRecord(body.details) && isRecord(body.details.fieldErrors))) {
    return null;
  }

  const fields = body.details.fieldErrors;
  const hasError = (field: 'email' | 'input' | 'taxYear') => {
    if (!Object.hasOwn(fields, field)) return false;
    const issues = fields[field];
    return (
      Array.isArray(issues) &&
      issues.length > 0 &&
      issues.every((issue) => typeof issue === 'string' && issue.trim().length > 0)
    );
  };

  if (hasError('email')) {
    return { message: 'Please check your email address and try again.', field: 'email' };
  }
  if (hasError('input') || hasError('taxYear')) {
    return { message: 'Check your numbers and calculate again before emailing.' };
  }
  return null;
}

interface EmailResultsDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  openerRef: RefObject<HTMLButtonElement | null>;
  comparison: StrategyComparison | null;
  emailInput: DirectorEmailInput | null;
  unavailableReason?: string | null;
}

export function EmailResultsDialog({
  open,
  onOpenChange,
  openerRef,
  comparison,
  emailInput,
  unavailableReason = null,
}: EmailResultsDialogProps) {
  const renderedState = useDirectorGuideStore();
  const emailInputId = useId();
  const inputRef = useRef<HTMLInputElement>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const successCloseRef = useRef<HTMLButtonElement>(null);
  const requestRef = useRef<AbortController | null>(null);
  const [email, setEmail] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [guardError, setGuardError] = useState('');
  const [requestError, setRequestError] = useState<RequestError | null>(null);
  const [sentEmail, setSentEmail] = useState('');
  const submitError = guardError || requestError?.message;
  const emailError = !guardError && requestError?.field === 'email';
  const canSend = !unavailableReason && !!(comparison && emailInput);
  const sendableScenario = open && canSend ? comparison : null;

  useEffect(() => {
    if (open) trackEmailOpened();
  }, [open]);

  // The comparison identifies the calculated scenario; emailInput is rebuilt on each render.
  // Retire the request before the next dialog state is shown, even if fetch ignores abort.
  useLayoutEffect(() => {
    if (!open) {
      setEmail('');
      setGuardError('');
    }
    setIsLoading(false);
    setRequestError(null);
    setSentEmail('');

    if (!sendableScenario) return;
    return () => {
      const request = requestRef.current;
      requestRef.current = null;
      request?.abort();
    };
  }, [open, sendableScenario]);

  useLayoutEffect(() => {
    if (!(open && sentEmail)) return;
    const active = document.activeElement;
    if (active === document.body || active === dialogRef.current) {
      successCloseRef.current?.focus();
    }
  }, [open, sentEmail]);

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!open || requestRef.current) return;

    // A store edit and submit can arrive in one task, before React updates the guard props.
    if (useDirectorGuideStore.getState() !== renderedState) {
      setGuardError('Results changed. Check the current scenario before emailing.');
      return;
    }

    // Use native validation
    if (!inputRef.current?.validity.valid) {
      inputRef.current?.reportValidity();
      return;
    }

    if (unavailableReason || !(comparison && emailInput)) {
      setGuardError(unavailableReason || 'No results to send right now.');
      return;
    }

    const normalizedEmail = email.trim().toLowerCase();
    const request = new AbortController();
    requestRef.current = request;
    const isCurrentRequest = () => requestRef.current === request;

    setGuardError('');
    setRequestError(null);
    setIsLoading(true);

    try {
      const response = await fetch('/api/send-director-results', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          email: normalizedEmail,
          input: emailInput,
          taxYear: TAX_YEAR,
        }),
        signal: request.signal,
      });

      if (!isCurrentRequest()) return;
      if (!response.ok) {
        if (response.status === 400) {
          const body: unknown = await response.json().catch(() => null);
          if (!isCurrentRequest()) return;
          setRequestError(readValidationError(body) ?? { message: REQUEST_FAILURE_MESSAGE });
        } else if (response.status === 429) {
          setRequestError({
            message: 'Too many requests. Please wait a minute before trying again.',
          });
        } else if (response.status >= 500) {
          setRequestError({ message: 'Email is temporarily unavailable. Try again later.' });
        } else {
          setRequestError({ message: REQUEST_FAILURE_MESSAGE });
        }
        return;
      }

      trackEmailSent();
      setSentEmail(normalizedEmail);
      setEmail('');
    } catch {
      if (isCurrentRequest()) {
        setRequestError({ message: 'Could not connect. Check your connection and try again.' });
      }
    } finally {
      if (isCurrentRequest()) {
        requestRef.current = null;
        setIsLoading(false);
      }
    }
  };

  const handleClose = () => {
    if (!isLoading) {
      onOpenChange(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleClose}>
      <DialogContent
        ref={dialogRef}
        className='rounded-sm border-border/60 bg-card text-card-foreground shadow-none sm:max-w-md'
        onCloseAutoFocus={(event) => {
          const opener = openerRef.current;
          openerRef.current = null;
          if (opener?.isConnected && !opener.disabled) {
            event.preventDefault();
            opener.focus();
          }
        }}
      >
        <DialogHeader>
          <DialogTitle className='flex items-center gap-2 text-card-foreground'>
            <Mail className='size-5' aria-hidden='true' />
            Email Your Results
          </DialogTitle>
          <DialogDescription className='text-muted-foreground'>
            When you select Send Results, we send your email address and calculator inputs to our
            server to recalculate your results. Brevo receives your email address and the resulting
            breakdown to deliver the email. See our{' '}
            <Link href='/privacy' className='text-primary underline hover:text-primary/80'>
              privacy policy
            </Link>
            .
          </DialogDescription>
        </DialogHeader>

        <div className='mt-4'>
          <div role='status' aria-atomic='true'>
            {sentEmail && (
              <div className='rounded-sm border border-success/30 bg-success/10 p-4 text-sm text-success'>
                Results sent to {sentEmail}. You can close this dialog or send the report to a
                different address.
              </div>
            )}
          </div>
          {sentEmail ? (
            <div className='mt-4 flex justify-end gap-3'>
              <Button
                type='button'
                variant='ghost'
                onClick={() => {
                  setEmail('');
                  setSentEmail('');
                }}
                className='text-muted-foreground hover:text-foreground'
              >
                <RotateCcw className='mr-2 h-4 w-4' aria-hidden='true' />
                Send Another
              </Button>
              <Button
                ref={successCloseRef}
                type='button'
                variant='outline'
                onClick={() => onOpenChange(false)}
              >
                Close
              </Button>
            </div>
          ) : (
            <form onSubmit={handleSubmit} className='space-y-4'>
              <div className='space-y-2'>
                <label htmlFor={emailInputId} className='text-sm font-medium text-card-foreground'>
                  Email address
                </label>
                <div className='relative'>
                  <Mail
                    className='absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground'
                    aria-hidden='true'
                  />
                  <Input
                    ref={inputRef}
                    id={emailInputId}
                    type='email'
                    required
                    autoComplete='email'
                    placeholder='you@example.com'
                    value={email}
                    onChange={(e) => {
                      setEmail(e.target.value);
                      setGuardError('');
                      setRequestError(null);
                    }}
                    onBlur={(e) => setEmail(e.target.value.trim())}
                    className='border-border/60 bg-background pl-10 text-foreground placeholder:text-muted-foreground'
                    disabled={isLoading}
                    autoFocus
                    aria-invalid={emailError}
                    aria-describedby={emailError ? `${emailInputId}-error` : `${emailInputId}-hint`}
                  />
                </div>
                <p id={`${emailInputId}-hint`} className='text-xs text-muted-foreground'>
                  You&apos;ll receive a director pay and tax breakdown. Company key dates are not
                  included.
                </p>
                {submitError && (
                  <p id={`${emailInputId}-error`} className='text-sm text-destructive' role='alert'>
                    {submitError}
                  </p>
                )}
              </div>

              {unavailableReason && (
                <p role='status' className='text-sm text-warning'>
                  {unavailableReason}
                </p>
              )}

              <div className='flex justify-end gap-3'>
                <Button
                  type='button'
                  variant='ghost'
                  onClick={handleClose}
                  disabled={isLoading}
                  className='text-muted-foreground hover:text-foreground'
                >
                  Cancel
                </Button>
                <Button type='submit' disabled={isLoading || !email.trim() || !canSend}>
                  {isLoading ? 'Sending...' : 'Send Results'}
                </Button>
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}

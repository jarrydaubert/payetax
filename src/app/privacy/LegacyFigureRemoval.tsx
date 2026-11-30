'use client';

import { useId, useState } from 'react';
import { Button } from '@/components/ui/button';

const PREFERENCE_KEY = 'payetax-remember-figures';
const LEGACY_KEYS = [PREFERENCE_KEY, 'tax-calculator-storage', 'director-guide-storage'];

function removeLegacyKeys() {
  let complete = true;
  for (const key of LEGACY_KEYS) {
    try {
      window.localStorage.removeItem(key);
    } catch {
      complete = false;
    }
  }
  return complete;
}

export function LegacyFigureRemoval() {
  const warningId = useId();
  const [status, setStatus] = useState<'idle' | 'pending' | 'complete' | 'incomplete'>('idle');

  async function handleRemove() {
    setStatus('pending');
    try {
      // Older consent-aware calculators use this lock for saving and clearing.
      const locks = navigator.locks;
      const complete = locks
        ? await locks.request(PREFERENCE_KEY, removeLegacyKeys)
        : removeLegacyKeys();
      setStatus(complete ? 'complete' : 'incomplete');
    } catch {
      setStatus('incomplete');
    }
  }

  return (
    <div className='space-y-3 rounded-sm border border-border bg-background p-4'>
      <p id={warningId}>
        Older versions of PayeTax could save figures. Finish and close other PayeTax tabs and
        installed app windows before removing saved figures. Older versions left open can clear an
        open calculation or save figures again after removal.
      </p>
      <Button
        type='button'
        variant='destructive'
        size='touch'
        aria-describedby={warningId}
        disabled={status === 'pending'}
        onClick={handleRemove}
      >
        Remove previously saved figures
      </Button>
      <p role='status' className='text-sm'>
        {status === 'pending' && 'Removing previously saved figures…'}
        {status === 'complete' &&
          'Removal complete for this browser or installed app. Your analytics choice is unchanged.'}
        {status === 'incomplete' &&
          'Some previously saved data may remain. Check that site storage is allowed and try again, or remove this site’s data in your browser settings.'}
      </p>
    </div>
  );
}

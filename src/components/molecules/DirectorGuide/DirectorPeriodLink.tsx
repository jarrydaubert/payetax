'use client';

export function DirectorPeriodLink() {
  return (
    // biome-ignore lint/a11y/useValidAnchor: Open the disclosure before native fragment navigation.
    <a
      className='font-medium text-primary underline underline-offset-2'
      href='#director-periods'
      onClick={() => {
        const disclosure = document.getElementById('director-periods')?.closest('details');
        if (disclosure) disclosure.open = true;
      }}
    >
      First, short or split accounts? Check your periods
    </a>
  );
}

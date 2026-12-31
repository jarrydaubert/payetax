import { render, screen } from '@testing-library/react';
import { formatIsoDateForDisplay, RATES_LAST_VERIFIED } from '@/constants/freshness';
import { SITE_URL } from '@/lib/metadata';
import { metadata } from '../layout';
import AboutPage from '../page';

describe('AboutPage', () => {
  it('introduces the three parts of PayeTax and explains the limits of its estimates', () => {
    render(<AboutPage />);

    expect(screen.getByRole('heading', { level: 1 })).toHaveTextContent('pay, tax and money');
    expect(screen.getByRole('heading', { name: 'A steady-pay estimate' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Worked examples' })).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: 'Why might the figures differ?' }),
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /TaxInsights/i })).toHaveAttribute('href', '/blog');
    expect(document.body).not.toHaveTextContent(/Jarryd|Aubert|test lab|R&D|software tester/i);
    expect(screen.getByText('Rates checked')).toBeInTheDocument();
    expect(
      screen.getByRole('heading', { name: formatIsoDateForDisplay(RATES_LAST_VERIFIED) }),
    ).toBeInTheDocument();
    expect(screen.getByText('Limits')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Guidance only' })).toBeInTheDocument();

    const openCalculatorLink = screen.getByRole('link', {
      name: /Open calculator/i,
    });
    expect(openCalculatorLink).toHaveAttribute('href', '/');

    const complianceLinks = screen.getAllByRole('link', {
      name: /View sources|Compliance and sources/i,
    });
    expect(complianceLinks.some((link) => link.getAttribute('href') === '/compliance')).toBe(true);

    const directorLink = screen.getByRole('link', {
      name: /Director Intelligence/i,
    });
    expect(directorLink).toHaveAttribute('href', '/tools/director-guide');
    expect(screen.queryByRole('button', { name: /Send feedback/i })).not.toBeInTheDocument();
  });

  it('uses product metadata and keeps the About breadcrumb without a personal profile', () => {
    const { container } = render(<AboutPage />);

    expect(metadata.title).toBe('About PayeTax | UK pay, tax and money');
    expect(metadata.description).toMatch(/calculator.*TaxInsights.*Director Intelligence/);
    expect(JSON.stringify(metadata)).not.toMatch(/Jarryd|Aubert|R&D|software tester/i);

    const schemas = Array.from(
      container.querySelectorAll('script[type="application/ld+json"]'),
      (script) => JSON.parse(script.textContent ?? ''),
    );
    expect(schemas).toEqual([
      expect.objectContaining({
        '@type': 'BreadcrumbList',
        itemListElement: [
          expect.objectContaining({ name: 'Home', item: SITE_URL }),
          expect.objectContaining({ name: 'About', item: `${SITE_URL}/about` }),
        ],
      }),
    ]);
  });
});

/**
 * @jest-environment jsdom
 */
// src/components/molecules/__tests__/TaxTrapInlineAlert.test.tsx

import { fireEvent, render, screen } from '@testing-library/react';
import { TaxTrapInlineAlert } from '../TaxTrapInlineAlert';

describe('TaxTrapInlineAlert', () => {
  // Mock localStorage
  const localStorageMock = (() => {
    let store: Record<string, string> = {};
    return {
      getItem: (key: string) => store[key] || null,
      setItem: (key: string, value: string) => {
        store[key] = value.toString();
      },
      removeItem: (key: string) => {
        delete store[key];
      },
      clear: () => {
        store = {};
      },
    };
  })();

  beforeEach(() => {
    Object.defineProperty(window, 'localStorage', {
      value: localStorageMock,
      writable: true,
    });
    localStorageMock.clear();
  });

  describe('Rendering and Content', () => {
    it('explains the taper from the supplied policy threshold', () => {
      render(<TaxTrapInlineAlert taperThreshold={101000} suggestedPension={10000} />);

      expect(screen.getByText('Tax Trap Alert')).toBeInTheDocument();
      expect(screen.getByText(/adjusted net income rises above £101,000/)).toBeInTheDocument();
      expect(screen.getByText(/PAYE tax code may use a different allowance/)).toBeInTheDocument();
    });

    it('should display suggested pension amount in description when callback provided', () => {
      const mockCallback = jest.fn();
      render(
        <TaxTrapInlineAlert
          taperThreshold={100000}
          suggestedPension={12500}
          onApplyPension={mockCallback}
        />,
      );

      expect(screen.getByText(/Add £12,500 to your pension/)).toBeInTheDocument();
    });

    it('should display suggested pension amount in button', () => {
      const mockCallback = jest.fn();
      render(
        <TaxTrapInlineAlert
          taperThreshold={100000}
          suggestedPension={15000}
          onApplyPension={mockCallback}
        />,
      );

      expect(screen.getByRole('button', { name: /Add £15,000 to Pension/i })).toBeInTheDocument();
    });

    it('should NOT show pension suggestion when no callback provided', () => {
      render(<TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />);

      expect(screen.queryByRole('button', { name: /Add.*to Pension/i })).not.toBeInTheDocument();
      expect(screen.queryByText(/Add.*to your pension/)).not.toBeInTheDocument();
    });
  });

  describe('Pension Button Interaction', () => {
    it('should call onApplyPension with correct amount when button clicked', () => {
      const mockCallback = jest.fn();
      render(
        <TaxTrapInlineAlert
          taperThreshold={100000}
          suggestedPension={12000}
          onApplyPension={mockCallback}
        />,
      );

      const button = screen.getByRole('button', { name: /Add £12,000 to Pension/i });
      fireEvent.click(button);

      expect(mockCallback).toHaveBeenCalledTimes(1);
      expect(mockCallback).toHaveBeenCalledWith(12000);
    });

    it('should call onApplyPension with different amount', () => {
      const mockCallback = jest.fn();
      render(
        <TaxTrapInlineAlert
          taperThreshold={100000}
          suggestedPension={18500}
          onApplyPension={mockCallback}
        />,
      );

      const button = screen.getByRole('button', { name: /Add £18,500 to Pension/i });
      fireEvent.click(button);

      expect(mockCallback).toHaveBeenCalledWith(18500);
    });
  });

  describe('Dismiss Functionality', () => {
    it('should render dismiss button', () => {
      render(<TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />);

      const dismissButton = screen.getByRole('button', { name: /Dismiss tax trap alert/i });
      expect(dismissButton).toBeInTheDocument();
    });

    it('should hide alert when dismiss button is clicked', () => {
      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      const dismissButton = screen.getByRole('button', { name: /Dismiss tax trap alert/i });
      fireEvent.click(dismissButton);

      // Alert should be removed from DOM
      expect(container.firstChild).toBeNull();
    });

    it('should save dismissal to localStorage', () => {
      render(<TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />);

      const dismissButton = screen.getByRole('button', { name: /Dismiss tax trap alert/i });
      fireEvent.click(dismissButton);

      expect(localStorageMock.getItem('taxTrapAlertDismissed')).toBe('true');
    });

    it('should not render if already dismissed (from localStorage)', () => {
      // Pre-set localStorage as if user previously dismissed
      localStorageMock.setItem('taxTrapAlertDismissed', 'true');

      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      // Alert should not render
      expect(container.firstChild).toBeNull();
    });

    it('should handle localStorage errors gracefully', () => {
      // Mock localStorage to throw error
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      const mockGetItem = jest.fn(() => {
        throw new Error('localStorage disabled');
      });
      Object.defineProperty(window, 'localStorage', {
        value: { getItem: mockGetItem },
        writable: true,
      });

      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      // Should still render (graceful fallback)
      expect(container.firstChild).not.toBeNull();
      expect(consoleWarnSpy).toHaveBeenCalledWith(
        expect.stringContaining('localStorage unavailable'),
        expect.any(Error),
      );

      consoleWarnSpy.mockRestore();
    });

    it('should dismiss in UI even if localStorage.setItem fails', () => {
      const consoleWarnSpy = jest.spyOn(console, 'warn').mockImplementation();
      const mockSetItem = jest.fn(() => {
        throw new Error('localStorage full');
      });
      Object.defineProperty(window, 'localStorage', {
        value: {
          ...localStorageMock,
          setItem: mockSetItem,
        },
        writable: true,
      });

      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      const dismissButton = screen.getByRole('button', { name: /Dismiss tax trap alert/i });
      fireEvent.click(dismissButton);

      // Should still dismiss in UI
      expect(container.firstChild).toBeNull();
      expect(consoleWarnSpy).toHaveBeenCalled();

      consoleWarnSpy.mockRestore();
    });
  });

  describe('Icons and Styling', () => {
    it('should render AlertTriangle icon', () => {
      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      // AlertTriangle has aria-hidden
      const icons = container.querySelectorAll('[aria-hidden="true"]');
      expect(icons.length).toBeGreaterThan(0);
    });

    it('should use warning variant for Alert', () => {
      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      const alert = container.querySelector('[role="status"]');
      expect(alert).toHaveClass('border-2');
    });

    it('should apply warning styling on pension button', () => {
      const mockCallback = jest.fn();
      render(
        <TaxTrapInlineAlert
          taperThreshold={100000}
          suggestedPension={10000}
          onApplyPension={mockCallback}
        />,
      );

      const button = screen.getByRole('button', { name: /Add.*to Pension/i });
      expect(button).toHaveClass('border-warning/40');
      expect(button).toHaveClass('bg-card');
      expect(button).toHaveClass('text-warning');
    });
  });

  describe('Edge Cases', () => {
    it('should handle £0 suggested pension', () => {
      const mockCallback = jest.fn();
      render(
        <TaxTrapInlineAlert
          taperThreshold={100000}
          suggestedPension={0}
          onApplyPension={mockCallback}
        />,
      );

      expect(screen.getByRole('button', { name: /Add £0 to Pension/i })).toBeInTheDocument();
    });

    it('should handle very large suggested pension', () => {
      const mockCallback = jest.fn();
      render(
        <TaxTrapInlineAlert
          taperThreshold={100000}
          suggestedPension={60000}
          onApplyPension={mockCallback}
        />,
      );

      expect(screen.getByRole('button', { name: /Add £60,000 to Pension/i })).toBeInTheDocument();
    });
  });

  describe('Accessibility', () => {
    it('should have proper ARIA label on dismiss button', () => {
      render(<TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />);

      const dismissButton = screen.getByRole('button', { name: /Dismiss tax trap alert/i });
      expect(dismissButton).toHaveAttribute('aria-label', 'Dismiss tax trap alert');
    });

    it('should have role="status" on the Alert component (non-destructive)', () => {
      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      const alert = container.querySelector('[role="status"]');
      expect(alert).toBeInTheDocument();
    });

    it('should hide decorative icons from screen readers', () => {
      const { container } = render(
        <TaxTrapInlineAlert taperThreshold={100000} suggestedPension={10000} />,
      );

      const icons = container.querySelectorAll('[aria-hidden="true"]');
      expect(icons.length).toBeGreaterThan(0);
    });
  });
});

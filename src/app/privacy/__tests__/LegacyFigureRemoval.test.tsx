import { act, render, screen } from '@testing-library/react';
import userEvent from '@testing-library/user-event';
import { LegacyFigureRemoval } from '../LegacyFigureRemoval';

const keys = ['payetax-remember-figures', 'tax-calculator-storage', 'director-guide-storage'];
const removeButton = () => screen.getByRole('button', { name: 'Remove previously saved figures' });
const originalRemoveItem = Storage.prototype.removeItem;

describe('LegacyFigureRemoval', () => {
  beforeEach(() => {
    for (const key of keys) localStorage.setItem(key, 'synthetic historical data');
    localStorage.setItem('cookie-consent', 'synthetic consent');
    localStorage.setItem('pwa-install-banner-dismissed-at', 'synthetic timestamp');
  });

  afterEach(() => {
    jest.restoreAllMocks();
    Reflect.deleteProperty(navigator, 'locks');
    localStorage.clear();
  });

  it('removes only the named keys on explicit activation without a Web Lock', async () => {
    const user = userEvent.setup();
    const remove = jest.spyOn(Storage.prototype, 'removeItem');
    const get = jest.spyOn(Storage.prototype, 'getItem');
    const set = jest.spyOn(Storage.prototype, 'setItem');
    const clear = jest.spyOn(Storage.prototype, 'clear');
    render(<LegacyFigureRemoval />);

    expect(removeButton()).toHaveAccessibleDescription(/finish and close other PayeTax tabs/i);
    expect(removeButton()).toHaveAccessibleDescription(/save figures again after removal/i);
    expect(remove).not.toHaveBeenCalled();
    await user.click(removeButton());

    expect(screen.getByRole('status')).toHaveTextContent(/removal complete/i);
    expect(remove.mock.calls).toEqual(keys.map((key) => [key]));
    expect(get).not.toHaveBeenCalled();
    expect(set).not.toHaveBeenCalled();
    expect(clear).not.toHaveBeenCalled();
    expect(localStorage.getItem('cookie-consent')).toBe('synthetic consent');
    expect(localStorage.getItem('pwa-install-banner-dismissed-at')).toBe('synthetic timestamp');
  });

  it('waits for the old lock and prevents overlapping clicks while waiting', async () => {
    const user = userEvent.setup();
    const remove = jest.spyOn(Storage.prototype, 'removeItem');
    let grant: (() => void) | undefined;
    const request = jest.fn((_name: string, removeKeys: () => boolean) => {
      return new Promise<boolean>((resolve) => {
        grant = () => resolve(removeKeys());
      });
    });
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
    render(<LegacyFigureRemoval />);

    await user.click(removeButton());
    expect(removeButton()).toBeDisabled();
    expect(screen.getByRole('status')).toHaveTextContent(/removing previously saved figures/i);
    expect(request).toHaveBeenCalledWith(keys[0], expect.any(Function));
    expect(remove).not.toHaveBeenCalled();

    await act(async () => grant?.());
    expect(screen.getByRole('status')).toHaveTextContent(/removal complete/i);
    expect(remove.mock.calls).toEqual(keys.map((key) => [key]));
    expect(removeButton()).toBeEnabled();
  });

  it.each(keys)('reports a failure removing %s and permits retry', async (keyToBlock) => {
    const user = userEvent.setup();
    const remove = jest.spyOn(Storage.prototype, 'removeItem').mockImplementation(function (
      this: Storage,
      key,
    ) {
      if (key === keyToBlock) throw new DOMException('Blocked for test', 'SecurityError');
      originalRemoveItem.call(this, key);
    });
    render(<LegacyFigureRemoval />);

    await user.click(removeButton());
    expect(screen.getByRole('status')).toHaveTextContent(/some previously saved data may remain/i);
    expect(remove.mock.calls).toEqual(keys.map((key) => [key]));
    expect(localStorage.getItem(keyToBlock)).not.toBeNull();

    remove.mockRestore();
    await user.click(removeButton());
    expect(screen.getByRole('status')).toHaveTextContent(/removal complete/i);
    for (const key of keys) expect(localStorage.getItem(key)).toBeNull();
  });

  it('reports lock rejection without bypassing the lock', async () => {
    const user = userEvent.setup();
    const remove = jest.spyOn(Storage.prototype, 'removeItem');
    const request = jest
      .fn()
      .mockRejectedValue(new DOMException('Blocked for test', 'SecurityError'));
    Object.defineProperty(navigator, 'locks', { configurable: true, value: { request } });
    render(<LegacyFigureRemoval />);

    await user.click(removeButton());

    expect(screen.getByRole('status')).toHaveTextContent(/some previously saved data may remain/i);
    expect(removeButton()).toBeEnabled();
    expect(remove).not.toHaveBeenCalled();
  });
});

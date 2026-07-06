import { render, waitFor } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { EDITIONS } from '../editions';

// Smoke test: every edition renders the demo persona's content without throwing.
describe('editions', () => {
  it('lists every edition once, with unique ids and aliases', () => {
    const keys = EDITIONS.flatMap((e) => [e.id, ...e.aliases]);
    expect(new Set(keys).size).toBe(keys.length);
  });

  for (const edition of EDITIONS) {
    it(`renders ${edition.name} with the demo content`, async () => {
      const { default: App } = await edition.load();
      const { container } = render(<App />);
      // "Example Payments" comes from portfolio.json, not from the first-paint profile.
      await waitFor(() => expect(container.textContent).toContain('Example Payments'), { timeout: 10000 });
      expect(container.textContent).toContain('Mira Castell');
    });
  }
});

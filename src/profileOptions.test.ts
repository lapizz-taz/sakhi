import { expect, it } from 'vitest';
import policy from '../public/privacy.html?raw';
import { birthYears, MIN_AGE } from './profileOptions';

it('offers no birth year below the minimum age in the privacy policy', () => {
  expect(birthYears(2026)[0]).toBe(2026 - MIN_AGE);
  expect(policy).toContain(`children under ${MIN_AGE}`);
});

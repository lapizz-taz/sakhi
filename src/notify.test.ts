import { describe, expect, it } from 'vitest';
import { inexact } from './notify';

describe('notifications', () => {
  it('never ask for exact alarms, which would open Android settings', () => {
    expect(inexact([{ id: 1, title: 'a', body: 'b' }])[0].isExactNotification).toBe(false);
  });
  it('are only scheduled through notify.ts', () => {
    const files = import.meta.glob<string>(['./**/*.ts', './**/*.tsx', '!./notify.ts', '!./**/*.test.ts'], { query: '?raw', import: 'default', eager: true });
    expect(Object.keys(files).length).toBeGreaterThan(10);
    expect(Object.keys(files).filter((f) => files[f].includes('LocalNotifications.schedule'))).toEqual([]);
  });
});

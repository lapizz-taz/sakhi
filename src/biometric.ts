/** Fingerprint / face unlock (Android only). The PIN is kept in the Android Keystore, released only after a biometric check. */
import { Capacitor, registerPlugin } from '@capacitor/core';

interface Bio {
  status(): Promise<{ available: boolean; enrolled: boolean; enabled: boolean }>;
  enable(o: { secret: string; title?: string }): Promise<void>;
  unlock(o?: { title?: string }): Promise<{ secret: string }>;
  disable(): Promise<void>;
}
const Native = registerPlugin<Bio>('SakhiBiometric');

export async function bioStatus() {
  if (!Capacitor.isNativePlatform()) return { available: false, enrolled: false, enabled: false };
  try { return await Native.status(); } catch { return { available: false, enrolled: false, enabled: false }; }
}
export const bioEnable = (pin: string) => Native.enable({ secret: pin });
export const bioDisable = () => (Capacitor.isNativePlatform() ? Native.disable().catch(() => {}) : Promise.resolve());

/** Returns the PIN, or null if cancelled. Throws { code: 'INVALIDATED' } when a new fingerprint was enrolled. */
export async function bioUnlock(): Promise<string | null> {
  try { return (await Native.unlock()).secret; }
  catch (e) {
    const code = (e as { code?: string }).code;
    if (code === 'CANCELLED') return null;
    throw e;
  }
}

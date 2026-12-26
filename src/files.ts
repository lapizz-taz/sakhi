/** Saving and sharing files the user asked for (backup, doctor report). Nothing is sent anywhere unless the user picks an app in the share sheet. */
import { Capacitor } from '@capacitor/core';
import { Directory, Encoding, Filesystem } from '@capacitor/filesystem';
import { Share } from '@capacitor/share';

export async function shareFile(name: string, text: string, mime: string, title: string): Promise<void> {
  if (!Capacitor.isNativePlatform()) {
    const url = URL.createObjectURL(new Blob([text], { type: mime }));
    const a = document.createElement('a');
    a.href = url; a.download = name; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const res = await Filesystem.writeFile({ path: name, data: text, directory: Directory.Cache, encoding: Encoding.UTF8 });
  await Share.share({ title, files: [res.uri], dialogTitle: title });
}

/** Set while the file picker is open. Coming back from it before this time does not lock the app, or the chosen file would be lost. */
export const picking = { until: 0 };

export function pickTextFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    // Android greys out file types it does not know, such as .sakhi, so the picker there shows every file.
    if (!Capacitor.isNativePlatform()) input.accept = accept;
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? await f.text() : null);
    };
    picking.until = Date.now() + 5 * 60e3;
    input.click();
  });
}

/** Opens the share sheet with text (Android), or the browser's share / clipboard. */
export async function shareText(title: string, text: string): Promise<void> {
  if (Capacitor.isNativePlatform()) { await Share.share({ title, text, dialogTitle: title }); return; }
  if (navigator.share) { await navigator.share({ title, text }); return; }
  throw new Error('no share');
}

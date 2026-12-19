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

export function pickTextFile(accept: string): Promise<string | null> {
  return new Promise((resolve) => {
    const input = document.createElement('input');
    input.type = 'file';
    input.accept = accept;
    input.onchange = async () => {
      const f = input.files?.[0];
      resolve(f ? await f.text() : null);
    };
    input.click();
  });
}

/** Opens the share sheet with text (Android), or the browser's share / clipboard. */
export async function shareText(title: string, text: string): Promise<void> {
  if (Capacitor.isNativePlatform()) { await Share.share({ title, text, dialogTitle: title }); return; }
  if (navigator.share) { await navigator.share({ title, text }); return; }
  throw new Error('no share');
}

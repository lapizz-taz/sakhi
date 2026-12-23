/**
 * The only place that hands notifications to Android.
 *
 * The plugin asks for exact alarms by default. On Android 14+ that opens the system "Alarms &
 * reminders" screen on every call until it is allowed. A cycle reminder does not need to be exact
 * to the minute, so Sakhi always uses normal alarms and does not request the permission.
 * Leave `schedule` out to show a notification straight away.
 */
import { LocalNotifications, type LocalNotificationSchema } from '@capacitor/local-notifications';

export const inexact = (list: LocalNotificationSchema[]): LocalNotificationSchema[] =>
  list.map((n) => ({ ...n, isExactNotification: false }));

export async function notify(list: LocalNotificationSchema[]): Promise<void> {
  if (list.length) await LocalNotifications.schedule({ notifications: inexact(list) });
}

package app.sakhi.cycle;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.json.JSONObject;

/**
 * Home-screen widget. Reads a small summary the app writes only when the user turns the widget on
 * (Settings > Appearance): the last period start and the predicted next start. No other health data.
 */
public class SakhiWidget extends AppWidgetProvider {

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }

    static RemoteViews build(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.sakhi_widget);
        String big = "Sakhi";
        String small = "Turn on the widget in Settings";
        try {
            SharedPreferences sp = ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
            String raw = sp.getString("sakhi.widget", null);
            if (raw != null) {
                JSONObject o = new JSONObject(raw);
                LocalDate today = LocalDate.now();
                if (o.optString("mode").equals("partner")) {
                    String n = o.optString("name", "Her");
                    big = o.optString("big", "Sakhi");
                    small = o.optString("small", "");
                    if (o.optBoolean("periodNow") && o.has("periodStart")) {
                        long d = ChronoUnit.DAYS.between(LocalDate.parse(o.getString("periodStart")), today) + 1;
                        big = n + "'s period: day " + d;
                        small = "Open Sakhi for the latest";
                    } else if (o.has("next")) {
                        long in = ChronoUnit.DAYS.between(today, LocalDate.parse(o.getString("next")));
                        big = in > 1 ? n + "'s period in " + in + " days" : in == 1 ? n + "'s period tomorrow" : n + "'s period may start";
                        small = "Open Sakhi for the latest";
                    }
                } else if (o.optString("mode").equals("pregnancy")) {
                    long days = ChronoUnit.DAYS.between(LocalDate.parse(o.getString("lmp")), today);
                    big = "Week " + (days / 7);
                    small = "Pregnancy";
                } else {
                    LocalDate start = LocalDate.parse(o.getString("start"));
                    LocalDate next = LocalDate.parse(o.getString("next"));
                    long day = ChronoUnit.DAYS.between(start, today) + 1;
                    long in = ChronoUnit.DAYS.between(today, next);
                    big = "Day " + day;
                    if (in > 1) small = "Next period in " + in + " days";
                    else if (in == 1) small = "Next period tomorrow";
                    else if (in == 0) small = "Period may start today";
                    else small = "Period " + (-in) + (in == -1 ? " day late" : " days late");
                    if (!o.optBoolean("discreet", false)) {
                        small += " \u00b7 " + next.format(DateTimeFormatter.ofPattern("d MMM", Locale.ENGLISH));
                    }
                }
            }
        } catch (Exception e) {
            // Leave the default text.
        }
        v.setTextViewText(R.id.widget_big, big);
        v.setTextViewText(R.id.widget_small, small);
        Intent open = new Intent(ctx, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.widget_root, pi);
        return v;
    }

    /** Called when the app goes to the background, so the widget shows fresh data. */
    static void refresh(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SakhiWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }
}

package app.sakhi.cycle;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.graphics.Bitmap;
import android.graphics.BitmapFactory;
import android.text.format.DateUtils;
import android.util.Base64;
import android.view.View;
import android.widget.RemoteViews;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.net.HttpURLConnection;
import java.net.URL;
import java.nio.charset.StandardCharsets;
import java.time.Instant;
import javax.crypto.Cipher;
import javax.crypto.spec.GCMParameterSpec;
import javax.crypto.spec.SecretKeySpec;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * "Sakhi notes" home-screen widget: the latest note or doodle from the other person.
 * The app writes it to sakhi.note when it syncs. The widget also checks for new items itself
 * (about every 30 minutes) using sakhi.room, decrypting them on the phone like the app does.
 */
public class SakhiNoteWidget extends AppWidgetProvider {
    private static final String API = "https://sakhi-share.onrender.com";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
        final PendingResult pr = goAsync();
        new Thread(() -> {
            try { if (fetch(ctx)) refresh(ctx); } catch (Exception ignored) { }
            finally { pr.finish(); }
        }).start();
    }

    private static SharedPreferences prefs(Context ctx) {
        return ctx.getSharedPreferences("CapacitorStorage", Context.MODE_PRIVATE);
    }

    static RemoteViews build(Context ctx) {
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.sakhi_note_widget);
        String from = "Sakhi notes";
        String text = "Notes and doodles from your partner show up here";
        Bitmap img = null;
        try {
            SharedPreferences sp = prefs(ctx);
            String room = sp.getString("sakhi.room", null);
            String raw = sp.getString("sakhi.note", null);
            if (room == null) {
                text = "Turn on partner sharing in Sakhi to use this widget";
            } else if (raw == null) {
                from = new JSONObject(room).optString("who", "Your partner");
                text = "Nothing yet. Open Sakhi to send the first note";
            } else {
                JSONObject o = new JSONObject(raw);
                from = o.optString("who", "Your partner");
                String at = o.optString("at", "");
                if (!at.isEmpty()) {
                    long t = Instant.parse(at).toEpochMilli();
                    from += " \u00b7 " + DateUtils.getRelativeTimeSpanString(t, System.currentTimeMillis(), DateUtils.MINUTE_IN_MILLIS);
                }
                text = o.optString("text", "");
                String b64 = o.optString("img", "");
                if (!b64.isEmpty()) {
                    byte[] bytes = Base64.decode(b64, Base64.DEFAULT);
                    img = BitmapFactory.decodeByteArray(bytes, 0, bytes.length);
                }
            }
        } catch (Exception e) {
            // Keep the default text.
        }
        v.setTextViewText(R.id.note_from, from);
        v.setTextViewText(R.id.note_text, text);
        v.setViewVisibility(R.id.note_text, text.isEmpty() ? View.GONE : View.VISIBLE);
        if (img != null) {
            v.setImageViewBitmap(R.id.note_img, img);
            v.setViewVisibility(R.id.note_img, View.VISIBLE);
        } else {
            v.setViewVisibility(R.id.note_img, View.GONE);
        }
        Intent open = new Intent(ctx, MainActivity.class);
        PendingIntent pi = PendingIntent.getActivity(ctx, 1, open, PendingIntent.FLAG_IMMUTABLE | PendingIntent.FLAG_UPDATE_CURRENT);
        v.setOnClickPendingIntent(R.id.note_root, pi);
        return v;
    }

    /** Looks for a newer note or doodle from the other person. Returns true if the widget should redraw. */
    static boolean fetch(Context ctx) throws Exception {
        SharedPreferences sp = prefs(ctx);
        String roomRaw = sp.getString("sakhi.room", null);
        if (roomRaw == null) return false;
        JSONObject room = new JSONObject(roomRaw);
        long after = 0;
        String noteRaw = sp.getString("sakhi.note", null);
        if (noteRaw != null) after = new JSONObject(noteRaw).optLong("seq", 0);

        HttpURLConnection c = (HttpURLConnection) new URL(API + "/api/shares/" + room.getString("id") + "/room?after=" + after + "&limit=20").openConnection();
        c.setConnectTimeout(15000);
        c.setReadTimeout(60000);
        c.setRequestProperty("authorization", "Bearer " + room.getString("token"));
        if (c.getResponseCode() != 200) return false;
        ByteArrayOutputStream bo = new ByteArrayOutputStream();
        try (InputStream in = c.getInputStream()) {
            byte[] buf = new byte[8192];
            int n;
            while ((n = in.read(buf)) > 0) bo.write(buf, 0, n);
        }
        JSONArray items = new JSONObject(bo.toString("UTF-8")).getJSONArray("items");
        byte[] key = Base64.decode(room.getString("key"), Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP);
        String me = room.optString("me", "her");
        for (int i = items.length() - 1; i >= 0; i--) {
            JSONObject it = items.getJSONObject(i);
            JSONObject body;
            try { body = new JSONObject(decrypt(key, it.getString("blob"))); } catch (Exception e) { continue; }
            if (body.optString("from").equals(me)) continue;
            String k = body.optString("k");
            boolean draw = k.equals("gd") && body.optString("op").equals("draw");
            if (!k.equals("msg") && !k.equals("doodle") && !draw) continue;
            JSONObject note = new JSONObject();
            note.put("seq", it.getLong("seq"));
            note.put("at", it.getString("at"));
            note.put("who", body.optString("name", room.optString("who", "Your partner")));
            note.put("text", k.equals("msg") ? body.optString("text") : draw ? "Guess what I drew" : "");
            if (!k.equals("msg")) note.put("img", body.optString("img").replaceFirst("^data:image/\\w+;base64,", ""));
            sp.edit().putString("sakhi.note", note.toString()).apply();
            return true;
        }
        return false;
    }

    /** AES-256-GCM, matching the app: "<iv>.<ciphertext+tag>", both base64url. */
    private static String decrypt(byte[] key, String blob) throws Exception {
        String[] p = blob.split("\\.");
        int f = Base64.URL_SAFE | Base64.NO_PADDING | Base64.NO_WRAP;
        Cipher ci = Cipher.getInstance("AES/GCM/NoPadding");
        ci.init(Cipher.DECRYPT_MODE, new SecretKeySpec(key, "AES"), new GCMParameterSpec(128, Base64.decode(p[0], f)));
        return new String(ci.doFinal(Base64.decode(p[1], f)), StandardCharsets.UTF_8);
    }

    static void refresh(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, SakhiNoteWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, build(ctx));
    }
}

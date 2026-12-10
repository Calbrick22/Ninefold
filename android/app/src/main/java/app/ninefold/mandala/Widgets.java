package app.ninefold.mandala;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.res.Configuration;
import android.graphics.Bitmap;
import android.graphics.Canvas;
import android.graphics.Color;
import android.graphics.DashPathEffect;
import android.graphics.Paint;
import android.graphics.RectF;
import android.graphics.Typeface;
import android.net.Uri;
import android.os.Bundle;
import android.text.SpannableString;
import android.text.Spanned;
import android.text.style.ForegroundColorSpan;
import android.text.style.RelativeSizeSpan;
import android.widget.RemoteViews;

/** Draws the three home-screen widgets: Tonight, Mandala and Week. */
final class Widgets {

    private Widgets() {}

    /** Colours, following the phone's light or dark mode. */
    static final class Palette {
        final boolean dark;
        final int bg, text, muted, faint, track, accent, onAccent, onScore;

        Palette(Context c) {
            dark = (c.getResources().getConfiguration().uiMode & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            bg = dark ? 0xFF13152F : 0xFFFBFAFF;
            text = dark ? 0xFFFFFFFF : 0xFF15162B;
            muted = dark ? 0xA6E2E6FF : 0x9915162B;
            faint = dark ? 0x4DE2E6FF : 0x4015162B;
            track = dark ? 0x1FFFFFFF : 0x1415162B;
            accent = dark ? 0xFF5FE4D0 : 0xFF009087;
            onAccent = dark ? 0xFF04201D : 0xFFFFFFFF;
            onScore = 0xFF10121F;
        }
    }

    static void updateAll(Context c) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(c);
        for (int id : mgr.getAppWidgetIds(new ComponentName(c, TonightWidget.class))) renderTonight(c, mgr, id);
        for (int id : mgr.getAppWidgetIds(new ComponentName(c, MandalaWidget.class))) renderMandala(c, mgr, id);
        for (int id : mgr.getAppWidgetIds(new ComponentName(c, WeekWidget.class))) renderWeek(c, mgr, id);
    }

    // ── Opening the app ─────────────────────────────────────────────────

    static PendingIntent open(Context c, String screen, int requestCode) {
        Intent i = new Intent(Intent.ACTION_VIEW, Uri.parse("ninefold://" + screen), c, MainActivity.class);
        i.addFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        return PendingIntent.getActivity(c, requestCode, i, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
    }

    // ── Sizes ───────────────────────────────────────────────────────────

    static float density(Context c) {
        return c.getResources().getDisplayMetrics().density;
    }

    /** The widget's current size in dp: {width, height}, as the launcher reports it. */
    static int[] sizeDp(Context c, AppWidgetManager mgr, int id, int defW, int defH) {
        Bundle o = mgr.getAppWidgetOptions(id);
        boolean landscape = c.getResources().getConfiguration().orientation == Configuration.ORIENTATION_LANDSCAPE;
        int w = o.getInt(landscape ? AppWidgetManager.OPTION_APPWIDGET_MAX_WIDTH : AppWidgetManager.OPTION_APPWIDGET_MIN_WIDTH, 0);
        int h = o.getInt(landscape ? AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT : AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT, 0);
        return new int[] {w > 0 ? w : defW, h > 0 ? h : defH};
    }

    // ── A · Tonight ─────────────────────────────────────────────────────

    static void renderTonight(Context c, AppWidgetManager mgr, int id) {
        WidgetData d = WidgetData.load(c);
        Palette p = new Palette(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_tonight);
        int[] size = sizeDp(c, mgr, id, 170, 170);
        int ringDp = Math.max(56, Math.min(size[0], size[1]) - 86);
        float frac = d.total > 0 ? (float) d.done / d.total : (d.doneTonight ? 1f : 0f);
        v.setImageViewBitmap(R.id.ring, ring(c, ringDp, frac, p.accent, p.track));
        v.setImageViewBitmap(R.id.mark, mark(c, 14, p));

        if (!d.hasData) {
            v.setTextViewText(R.id.count, "–");
            v.setTextViewText(R.id.left, "Open Ninefold");
        } else {
            SpannableString count = new SpannableString(d.done + "/" + d.total);
            int slash = String.valueOf(d.done).length();
            count.setSpan(new RelativeSizeSpan(0.55f), slash, count.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            count.setSpan(new ForegroundColorSpan(p.muted), slash, count.length(), Spanned.SPAN_EXCLUSIVE_EXCLUSIVE);
            v.setTextViewText(R.id.count, d.total > 0 ? (CharSequence) count : "–");
            int left = Math.max(0, d.total - d.done);
            v.setTextViewText(
                R.id.left,
                d.doneTonight ? "Checked in" : d.total == 0 ? "No habits tonight" : left == 0 ? "All done" : left + " left"
            );
        }
        v.setTextViewText(R.id.streak, String.valueOf(d.streak));
        v.setTextViewTextSize(R.id.count, android.util.TypedValue.COMPLEX_UNIT_SP, ringDp * 0.3f);
        v.setOnClickPendingIntent(R.id.widget_root, open(c, "checkin", 1));
        mgr.updateAppWidget(id, v);
    }

    // ── B · Mandala ─────────────────────────────────────────────────────

    static void renderMandala(Context c, AppWidgetManager mgr, int id) {
        WidgetData d = WidgetData.load(c);
        Palette p = new Palette(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_mandala);
        int[] size = sizeDp(c, mgr, id, 170, 170);
        int side = Math.max(80, Math.min(size[0], size[1]) - 20);
        v.setImageViewBitmap(R.id.grid, mandala(c, side, d, p));
        v.setOnClickPendingIntent(R.id.widget_root, open(c, "chart", 2));
        mgr.updateAppWidget(id, v);
    }

    // ── D · Week ────────────────────────────────────────────────────────

    static void renderWeek(Context c, AppWidgetManager mgr, int id) {
        WidgetData d = WidgetData.load(c);
        Palette p = new Palette(c);
        RemoteViews v = new RemoteViews(c.getPackageName(), R.layout.widget_week);
        int[] size = sizeDp(c, mgr, id, 320, 170);
        int stripW = Math.max(160, size[0] - 32);
        int stripH = Math.max(40, Math.min(76, size[1] - 104));
        v.setImageViewBitmap(R.id.mark, mark(c, 16, p));
        v.setImageViewBitmap(R.id.strip, week(c, stripW, stripH, d, p));
        v.setTextViewText(R.id.goal, !d.hasData ? "Ninefold" : d.hasGoal && !d.goalTitle.isEmpty() ? d.goalTitle : "Your week");
        v.setTextViewText(R.id.streak, d.streak == 1 ? "1-night streak" : d.streak + "-night streak");
        v.setTextViewText(R.id.button, d.doneTonight ? "Review" : "Check in");
        v.setOnClickPendingIntent(R.id.widget_root, open(c, "insights", 3));
        v.setOnClickPendingIntent(R.id.button, open(c, "checkin", 4));
        mgr.updateAppWidget(id, v);
    }

    // ── Drawing ─────────────────────────────────────────────────────────

    static Bitmap ring(Context c, int sizeDp, float frac, int color, int track) {
        float dp = density(c);
        int px = Math.round(sizeDp * dp);
        float sw = Math.max(6, sizeDp * 0.1f) * dp;
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        paint.setStyle(Paint.Style.STROKE);
        paint.setStrokeWidth(sw);
        paint.setStrokeCap(Paint.Cap.ROUND);
        RectF r = new RectF(sw / 2, sw / 2, px - sw / 2, px - sw / 2);
        paint.setColor(track);
        cv.drawArc(r, 0, 360, false, paint);
        if (frac > 0) {
            paint.setColor(color);
            cv.drawArc(r, -90, 360 * Math.min(1f, frac), false, paint);
        }
        return b;
    }

    /** The Ninefold mark: a 3×3 grid with the centre lit. */
    static Bitmap mark(Context c, int sizeDp, Palette p) {
        float dp = density(c);
        int px = Math.round(sizeDp * dp);
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint paint = new Paint(Paint.ANTI_ALIAS_FLAG);
        float gap = px / 12f;
        float cell = (px - 2 * gap) / 3f;
        for (int i = 0; i < 9; i++) {
            float x = (i % 3) * (cell + gap);
            float y = (i / 3) * (cell + gap);
            paint.setColor(i == 4 ? p.accent : p.faint);
            cv.drawRoundRect(new RectF(x, y, x + cell, y + cell), cell * 0.25f, cell * 0.25f, paint);
        }
        return b;
    }

    static int blend(int fg, int bg, float amount) {
        return Color.rgb(
            Math.round(Color.red(fg) * amount + Color.red(bg) * (1 - amount)),
            Math.round(Color.green(fg) * amount + Color.green(bg) * (1 - amount)),
            Math.round(Color.blue(fg) * amount + Color.blue(bg) * (1 - amount))
        );
    }

    /** Fits text into a width: shrinks it down to a minimum size, then shortens it with an ellipsis. */
    static String fit(Paint paint, String text, float maxWidth, float minSize) {
        while (paint.measureText(text) > maxWidth && paint.getTextSize() > minSize) paint.setTextSize(paint.getTextSize() - 0.5f);
        if (paint.measureText(text) <= maxWidth) return text;
        String t = text;
        while (t.length() > 1 && paint.measureText(t + "…") > maxWidth) t = t.substring(0, t.length() - 1);
        return t.trim() + "…";
    }

    static Bitmap mandala(Context c, int sideDp, WidgetData d, Palette p) {
        float dp = density(c);
        int px = Math.round(sideDp * dp);
        Bitmap b = Bitmap.createBitmap(px, px, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
        text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
        float gap = 5 * dp;
        float cell = (px - 2 * gap) / 3f;
        float radius = cell * 0.22f;
        float pad = cell * 0.12f;

        for (int i = 0; i < 9; i++) {
            float x = (i % 3) * (cell + gap);
            float y = (i / 3) * (cell + gap);
            RectF r = new RectF(x, y, x + cell, y + cell);

            if (i == 4) {
                fill.setStyle(Paint.Style.FILL);
                fill.setColor((p.accent & 0x00FFFFFF) | 0x24000000);
                cv.drawRoundRect(r, radius, radius, fill);
                fill.setStyle(Paint.Style.STROKE);
                fill.setStrokeWidth(1.5f * dp);
                fill.setColor(p.accent);
                cv.drawRoundRect(inset(r, 0.75f * dp), radius, radius, fill);
                text.setTextAlign(Paint.Align.CENTER);
                text.setTypeface(Typeface.DEFAULT_BOLD);
                text.setColor(p.text);
                text.setTextSize(cell * 0.3f);
                String pct = d.goalRate < 0 ? "–" : Math.round(d.goalRate * 100) + "%";
                cv.drawText(fit(text, pct, cell - 2 * pad, cell * 0.18f), r.centerX(), r.centerY() + cell * 0.05f, text);
                text.setTypeface(Typeface.create("sans-serif-medium", Typeface.NORMAL));
                text.setTextSize(cell * 0.15f);
                text.setColor(p.muted);
                cv.drawText("7 days", r.centerX(), r.centerY() + cell * 0.28f, text);
                continue;
            }

            WidgetData.Cell t = d.cells[i];
            if (t == null) {
                fill.setStyle(Paint.Style.STROKE);
                fill.setStrokeWidth(1.2f * dp);
                fill.setColor(p.faint);
                fill.setPathEffect(new DashPathEffect(new float[] {4 * dp, 3 * dp}, 0));
                cv.drawRoundRect(inset(r, 0.6f * dp), radius, radius, fill);
                fill.setPathEffect(null);
                continue;
            }
            fill.setStyle(Paint.Style.FILL);
            fill.setColor(blend(t.color, p.bg, p.dark ? 0.28f : 0.3f));
            cv.drawRoundRect(r, radius, radius, fill);

            text.setTextAlign(Paint.Align.LEFT);
            text.setColor(p.text);
            text.setTextSize(cell * 0.17f);
            String title = fit(text, t.title, cell - 2 * pad, cell * 0.13f);
            cv.drawText(title, x + pad, y + pad + text.getTextSize() * 0.85f, text);

            float barH = Math.max(3 * dp, cell * 0.075f);
            RectF track = new RectF(x + pad, y + cell - pad - barH, x + cell - pad, y + cell - pad);
            fill.setColor(p.track);
            cv.drawRoundRect(track, barH / 2, barH / 2, fill);
            if (t.rate > 0) {
                fill.setColor(t.rateColor);
                RectF bar = new RectF(track.left, track.top, track.left + track.width() * (float) Math.min(1, t.rate), track.bottom);
                cv.drawRoundRect(bar, barH / 2, barH / 2, fill);
            }
        }
        return b;
    }

    static Bitmap week(Context c, int wDp, int hDp, WidgetData d, Palette p) {
        float dp = density(c);
        int w = Math.round(wDp * dp);
        int h = Math.round(hDp * dp);
        Bitmap b = Bitmap.createBitmap(w, h, Bitmap.Config.ARGB_8888);
        Canvas cv = new Canvas(b);
        Paint fill = new Paint(Paint.ANTI_ALIAS_FLAG);
        Paint text = new Paint(Paint.ANTI_ALIAS_FLAG);
        text.setTextAlign(Paint.Align.CENTER);
        float gap = 7 * dp;
        float letterH = 16 * dp;
        float boxW = (w - 6 * gap) / 7f;
        float boxH = Math.min(boxW * 0.95f, h - letterH);
        float radius = Math.min(boxW, boxH) * 0.24f;

        for (int i = 0; i < 7; i++) {
            WidgetData.Day day = d.week[i];
            if (day == null) continue;
            float x = i * (boxW + gap);
            RectF r = new RectF(x, 0, x + boxW, boxH);
            boolean pending = day.isToday && !d.doneTonight;
            if (pending || day.score < 0) {
                fill.setStyle(Paint.Style.STROKE);
                fill.setStrokeWidth(1.4f * dp);
                fill.setColor(day.isToday ? p.accent : p.faint);
                fill.setPathEffect(new DashPathEffect(new float[] {4 * dp, 3 * dp}, 0));
                cv.drawRoundRect(inset(r, 0.7f * dp), radius, radius, fill);
                fill.setPathEffect(null);
                if (pending && d.total > 0) {
                    text.setTypeface(Typeface.DEFAULT_BOLD);
                    text.setTextSize(boxH * 0.26f);
                    text.setColor(p.muted);
                    cv.drawText(d.done + "/" + d.total, r.centerX(), r.centerY() + text.getTextSize() * 0.35f, text);
                }
            } else {
                fill.setStyle(Paint.Style.FILL);
                fill.setColor(day.color);
                cv.drawRoundRect(r, radius, radius, fill);
                text.setTypeface(Typeface.DEFAULT_BOLD);
                text.setTextSize(boxH * 0.3f);
                text.setColor(p.onScore);
                cv.drawText(String.valueOf(Math.round(day.score * 100)), r.centerX(), r.centerY() + text.getTextSize() * 0.35f, text);
            }
            text.setTypeface(day.isToday ? Typeface.DEFAULT_BOLD : Typeface.DEFAULT);
            text.setTextSize(11 * dp);
            text.setColor(day.isToday ? p.accent : p.muted);
            cv.drawText(day.letter == null ? "" : day.letter, r.centerX(), boxH + letterH - 3 * dp, text);
        }
        return b;
    }

    static RectF inset(RectF r, float by) {
        return new RectF(r.left + by, r.top + by, r.right - by, r.bottom - by);
    }
}

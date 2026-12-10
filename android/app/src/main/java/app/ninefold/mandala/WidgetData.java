package app.ninefold.mandala;

import android.content.Context;
import android.graphics.Color;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.TextStyle;
import java.time.temporal.ChronoUnit;
import java.util.Locale;
import org.json.JSONArray;
import org.json.JSONObject;

/**
 * The widgets' data: the snapshot the app saved, rolled forward if a new day has started
 * since (the app may not have been opened yet today).
 */
final class WidgetData {

    private static final String PREFS = "ninefold_widgets";
    private static final String KEY = "snapshot";

    static final class Cell {
        String title;
        int color;
        double rate = -1; // -1 = no data
        int rateColor;
    }

    static final class Day {
        String letter;
        double score = -1; // -1 = no data
        int color;
        boolean isToday;
    }

    boolean hasData;
    boolean hasGoal;
    int done;
    int total;
    boolean doneTonight;
    int streak;
    String goalTitle = "";
    double goalRate = -1;
    final Cell[] cells = new Cell[9];
    final Day[] week = new Day[7];

    static void save(Context context, String json) {
        context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString(KEY, json).apply();
    }

    static WidgetData load(Context context) {
        WidgetData d = new WidgetData();
        String json = context.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString(KEY, null);
        if (json == null) return d;
        try {
            d.parse(new JSONObject(json));
        } catch (Exception e) {
            d.hasData = false;
        }
        return d;
    }

    private static int color(JSONObject o, String key, int fallback) {
        String s = o.optString(key, "");
        if (s.isEmpty() || "null".equals(s)) return fallback;
        try {
            return Color.parseColor(s);
        } catch (IllegalArgumentException e) {
            return fallback;
        }
    }

    private static double num(JSONObject o, String key) {
        return o.isNull(key) ? -1 : o.optDouble(key, -1);
    }

    private void parse(JSONObject o) throws Exception {
        int cutoff = o.optInt("cutoffHour", 4);
        LocalDate snapDay = LocalDate.parse(o.getString("today"));
        LocalDate today = LocalDateTime.now().minusHours(cutoff).toLocalDate();
        long gap = Math.max(0, ChronoUnit.DAYS.between(snapDay, today));

        done = o.optInt("done");
        total = o.optInt("total");
        doneTonight = o.optBoolean("doneTonight");
        streak = o.optInt("streak");
        boolean checkedInToday = o.optBoolean("checkedInToday");

        JSONObject goal = o.optJSONObject("goal");
        if (goal != null) {
            hasGoal = true;
            goalTitle = goal.optString("title", "");
            goalRate = num(goal, "rate");
        }

        JSONArray cs = o.getJSONArray("cells");
        for (int i = 0; i < 9 && i < cs.length(); i++) {
            JSONObject c = cs.optJSONObject(i);
            if (c == null) continue;
            Cell cell = new Cell();
            cell.title = c.optString("title", "");
            cell.color = color(c, "color", 0xFF5FE4D0);
            cell.rate = num(c, "rate");
            cell.rateColor = color(c, "rateColor", 0xFF888888);
            cells[i] = cell;
        }

        Day[] snapWeek = new Day[7];
        JSONArray ws = o.getJSONArray("week");
        for (int i = 0; i < 7 && i < ws.length(); i++) {
            JSONObject w = ws.getJSONObject(i);
            Day day = new Day();
            day.letter = w.optString("letter", "");
            day.score = num(w, "score");
            day.color = color(w, "color", 0xFF888888);
            snapWeek[i] = day;
        }

        if (gap > 0) {
            // A new day has started since the app last saved: nothing is ticked yet today.
            streak = gap == 1 && checkedInToday ? streak : 0;
            done = 0;
            total = o.optInt("nextTotal", total);
            doneTonight = false;
        }
        for (int i = 0; i < 7; i++) {
            int from = (int) (i + Math.min(gap, 7));
            Day day;
            if (from < 7 && snapWeek[from] != null) {
                day = snapWeek[from];
            } else {
                day = new Day();
                day.letter = today.minusDays(6 - i).getDayOfWeek().getDisplayName(TextStyle.NARROW, Locale.getDefault());
            }
            day.isToday = i == 6;
            week[i] = day;
        }
        hasData = true;
    }
}

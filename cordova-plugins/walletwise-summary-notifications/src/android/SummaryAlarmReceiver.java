package id.walletwise.cordova.summaries;

import android.Manifest;
import android.app.AlarmManager;
import android.app.Notification;
import android.app.NotificationChannel;
import android.app.NotificationManager;
import android.app.PendingIntent;
import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.content.pm.PackageManager;
import android.database.Cursor;
import android.database.sqlite.SQLiteDatabase;
import android.media.AudioAttributes;
import android.media.RingtoneManager;
import android.net.Uri;
import android.os.Build;

import java.io.File;
import java.text.SimpleDateFormat;
import java.util.Calendar;
import java.util.Date;
import java.util.HashMap;
import java.util.Locale;
import java.util.Map;
import java.util.TimeZone;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;

public class SummaryAlarmReceiver extends BroadcastReceiver {
    private static final String PREFERENCES = "walletwise_summary_notifications";
    private static final String ACTION_ALARM = "id.walletwise.cordova.summary.GENERATE";
    private static final String EXTRA_ROUTE = "walletwise_summary_route";
    private static final String CHANNEL_ID = "walletwise_financial_summary_v2";
    private static final int ALARM_REQUEST_CODE = 741101;
    private static final int NOTIFICATION_ID = 741102;
    private static final ExecutorService EXECUTOR = Executors.newSingleThreadExecutor();

    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null || !ACTION_ALARM.equals(intent.getAction())) return;
        reconcileAsync(context.getApplicationContext());
    }

    static void reconcileAsync(Context context) {
        EXECUTOR.execute(() -> {
            try {
                ensureTables(context);
                boolean created = processDueSummaries(context);
                if (created) showNotification(context);
                scheduleNext(context);
            } catch (Exception error) {
                android.util.Log.e("WalletWiseSummary", "Gagal memproses ringkasan.", error);
            }
        });
    }

    static void ensureTables(Context context) {
        SQLiteDatabase database = openDatabase(context);
        try {
            database.execSQL(
                    "CREATE TABLE IF NOT EXISTS transaction_summaries (" +
                            "id TEXT PRIMARY KEY, periodKey TEXT NOT NULL UNIQUE, " +
                            "cadence TEXT NOT NULL, periodStart TEXT NOT NULL, periodEnd TEXT NOT NULL, " +
                            "generatedAt TEXT NOT NULL, incomeTotal INTEGER NOT NULL, " +
                            "expenseTotal INTEGER NOT NULL, readAt TEXT)");
            database.execSQL(
                    "CREATE TABLE IF NOT EXISTS transaction_summary_categories (" +
                            "summaryId TEXT NOT NULL, type TEXT NOT NULL, category TEXT NOT NULL, " +
                            "amount INTEGER NOT NULL, PRIMARY KEY(summaryId, type, category))");
        } finally {
            database.close();
        }
    }

    static boolean processDueSummaries(Context context) {
        SharedPreferences preferences =
                context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        if (!preferences.getBoolean("enabled", false)) return false;

        String cadence = preferences.getString("cadence", "daily");
        String time = preferences.getString("time", "");
        if (!isValidCadence(cadence) || !isValidTime(time)) return false;

        long lastProcessed = preferences.getLong("last_processed", System.currentTimeMillis());
        long now = System.currentTimeMillis();
        boolean createdAny = false;
        Calendar occurrence = nextOccurrence(lastProcessed, cadence, time);
        int processed = 0;
        while (occurrence.getTimeInMillis() <= now && processed < 5000) {
            long triggerAt = occurrence.getTimeInMillis();
            Period period = getPeriod(occurrence, cadence);
            String periodKey = cadence + ":" + period.key;
            String summaryId = periodKey;
            SummaryValues values = aggregate(context, period.start, triggerAt);
            boolean inserted = insertSummary(
                    context, summaryId, periodKey, cadence, period, triggerAt, values);
            createdAny |= inserted;

            if (!preferences.edit().putLong("last_processed", triggerAt).commit()) {
                throw new IllegalStateException("Status periode ringkasan gagal disimpan.");
            }
            lastProcessed = triggerAt;
            occurrence = nextOccurrence(lastProcessed, cadence, time);
            processed++;
        }
        if (processed >= 5000) {
            throw new IllegalStateException("Jumlah periode ringkasan tertunda terlalu banyak.");
        }
        return createdAny;
    }

    static void scheduleNext(Context context) {
        SharedPreferences preferences =
                context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        if (!preferences.getBoolean("enabled", false)) {
            cancel(context);
            return;
        }

        String cadence = preferences.getString("cadence", "daily");
        String time = preferences.getString("time", "");
        if (!isValidCadence(cadence) || !isValidTime(time)) return;
        long lastProcessed = preferences.getLong("last_processed", System.currentTimeMillis());
        long triggerAt = nextOccurrence(lastProcessed, cadence, time).getTimeInMillis();
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) throw new IllegalStateException("Alarm manager tidak tersedia.");

        PendingIntent pendingIntent = alarmPendingIntent(context);
        try {
            if (Build.VERSION.SDK_INT >= 23) {
                manager.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent);
            } else {
                manager.setExact(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent);
            }
        } catch (SecurityException error) {
            manager.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, triggerAt, pendingIntent);
        }
    }

    static void cancel(Context context) {
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        if (manager == null) return;
        PendingIntent pendingIntent = alarmPendingIntent(context);
        manager.cancel(pendingIntent);
        pendingIntent.cancel();
    }

    static boolean canScheduleExactAlarms(Context context) {
        if (Build.VERSION.SDK_INT < 31) return true;
        AlarmManager manager = (AlarmManager) context.getSystemService(Context.ALARM_SERVICE);
        return manager != null && manager.canScheduleExactAlarms();
    }

    static boolean canPostNotifications(Context context) {
        if (Build.VERSION.SDK_INT >= 33
                && context.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS)
                != PackageManager.PERMISSION_GRANTED) {
            return false;
        }
        if (Build.VERSION.SDK_INT < 24) return true;
        NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        return manager != null && manager.areNotificationsEnabled();
    }

    private static boolean insertSummary(
            Context context,
            String id,
            String periodKey,
            String cadence,
            Period period,
            long triggerAt,
            SummaryValues values) {
        SQLiteDatabase database = openDatabase(context);
        boolean inserted = false;
        try {
            database.beginTransaction();
            try (Cursor cursor = database.rawQuery(
                    "SELECT 1 FROM transaction_summaries WHERE periodKey = ?",
                    new String[]{periodKey})) {
                if (cursor.moveToFirst()) {
                    database.setTransactionSuccessful();
                    return false;
                }
            }

            database.execSQL(
                    "INSERT INTO transaction_summaries " +
                            "(id, periodKey, cadence, periodStart, periodEnd, generatedAt, " +
                            "incomeTotal, expenseTotal, readAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, NULL)",
                    new Object[]{
                            id, periodKey, cadence, toIso(period.start), toIso(triggerAt),
                            toIso(triggerAt), values.income, values.expense
                    });
            for (Map.Entry<String, Long> entry : values.categories.entrySet()) {
                String[] parts = entry.getKey().split("\u0000", 2);
                database.execSQL(
                        "INSERT INTO transaction_summary_categories (summaryId, type, category, amount) " +
                                "VALUES (?, ?, ?, ?)",
                        new Object[]{id, parts[0], parts[1], entry.getValue()});
            }
            database.setTransactionSuccessful();
            inserted = true;
        } finally {
            database.endTransaction();
            database.close();
        }
        return inserted;
    }

    private static SummaryValues aggregate(Context context, long start, long end) {
        SummaryValues values = new SummaryValues();
        if (end <= start) return values;

        SQLiteDatabase database = openDatabase(context);
        try {
            if (!hasTransactionsTable(database)) return values;
            try (Cursor cursor = database.rawQuery(
                    "SELECT type, amount, category, note, title, debtMovementType " +
                            "FROM transactions WHERE createdAt >= ? AND createdAt < ?",
                    new String[]{toIso(start), toIso(end)})) {
                while (cursor.moveToNext()) {
                    String type = cursor.getString(0);
                    long amount = cursor.getLong(1);
                    String category = cursor.isNull(2) ? "Lainnya" : cursor.getString(2);
                    String note = cursor.isNull(3) ? "" : cursor.getString(3).trim();
                    String title = cursor.isNull(4) ? "" : cursor.getString(4);
                    String debtMovement = cursor.isNull(5) ? "" : cursor.getString(5);
                    boolean adminFee = category.equals("Biaya Admin")
                            || title.toLowerCase(Locale.ROOT).startsWith("biaya admin transfer");
                    if (note.startsWith("[Transfer]") && !adminFee) continue;
                    if ("income".equals(type) && "disbursement".equals(debtMovement)) continue;
                    if (!"income".equals(type) && !"expense".equals(type)) continue;

                    if ("income".equals(type)) values.income += amount;
                    else values.expense += amount;
                    String key = type + "\u0000" + category;
                    Long current = values.categories.get(key);
                    values.categories.put(key, (current == null ? 0L : current) + amount);
                }
            }
        } finally {
            database.close();
        }
        return values;
    }

    private static boolean hasTransactionsTable(SQLiteDatabase database) {
        try (Cursor cursor = database.rawQuery(
                "SELECT 1 FROM sqlite_master WHERE type = 'table' AND name = 'transactions'", null)) {
            return cursor.moveToFirst();
        }
    }

    private static void showNotification(Context context) {
        if (!canPostNotifications(context)) return;
        NotificationManager manager =
                (NotificationManager) context.getSystemService(Context.NOTIFICATION_SERVICE);
        if (manager == null) return;
        Uri soundUri = getReminderSoundUri(context);
        if (Build.VERSION.SDK_INT >= 26) {
            NotificationChannel channel = new NotificationChannel(
                    CHANNEL_ID,
                    "Ringkasan keuangan",
                    NotificationManager.IMPORTANCE_HIGH);
            channel.setDescription("Pemberitahuan saat ringkasan transaksi baru tersedia.");
            channel.setSound(
                    soundUri,
                    new AudioAttributes.Builder()
                            .setUsage(AudioAttributes.USAGE_NOTIFICATION)
                            .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                            .build());
            manager.createNotificationChannel(channel);
        }

        Intent launchIntent = context.getPackageManager()
                .getLaunchIntentForPackage(context.getPackageName());
        if (launchIntent == null) return;
        launchIntent.putExtra(EXTRA_ROUTE, "/notifications");
        launchIntent.addFlags(Intent.FLAG_ACTIVITY_CLEAR_TOP | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        PendingIntent contentIntent = PendingIntent.getActivity(
                context, NOTIFICATION_ID, launchIntent, flags);

        int icon = context.getApplicationInfo().icon;
        Notification.Builder builder = Build.VERSION.SDK_INT >= 26
                ? new Notification.Builder(context, CHANNEL_ID)
                : new Notification.Builder(context);
        if (Build.VERSION.SDK_INT < 26) {
            builder.setPriority(Notification.PRIORITY_HIGH).setSound(soundUri);
        }
        Notification notification = builder
                .setSmallIcon(icon == 0 ? android.R.drawable.ic_dialog_info : icon)
                .setContentTitle("Ringkasan keuangan")
                .setContentText("Ringkasan transaksi terbaru Anda sudah tersedia.")
                .setAutoCancel(true)
                .setContentIntent(contentIntent)
                .build();
        manager.notify(NOTIFICATION_ID, notification);
    }

    private static Uri getReminderSoundUri(Context context) {
        int soundResource = context.getResources().getIdentifier(
                "reminder", "raw", context.getPackageName());
        if (soundResource == 0) {
            android.util.Log.e(
                    "WalletWiseSummary",
                    "File suara res/raw/reminder.wav tidak ditemukan; menggunakan suara notifikasi default.");
            return RingtoneManager.getDefaultUri(RingtoneManager.TYPE_NOTIFICATION);
        }
        return Uri.parse(
                "android.resource://" + context.getPackageName() + "/" + soundResource);
    }

    private static PendingIntent alarmPendingIntent(Context context) {
        Intent intent = new Intent(context, SummaryAlarmReceiver.class).setAction(ACTION_ALARM);
        int flags = PendingIntent.FLAG_UPDATE_CURRENT;
        if (Build.VERSION.SDK_INT >= 23) flags |= PendingIntent.FLAG_IMMUTABLE;
        return PendingIntent.getBroadcast(context, ALARM_REQUEST_CODE, intent, flags);
    }

    private static SQLiteDatabase openDatabase(Context context) {
        File databaseFile = context.getDatabasePath("walletwise.db");
        File parent = databaseFile.getParentFile();
        if (parent != null && !parent.exists() && !parent.mkdirs()) {
            throw new IllegalStateException("Folder database WalletWise gagal dibuat.");
        }
        return SQLiteDatabase.openDatabase(
                databaseFile.getAbsolutePath(),
                null,
                SQLiteDatabase.OPEN_READWRITE | SQLiteDatabase.CREATE_IF_NECESSARY);
    }

    private static Calendar nextOccurrence(long after, String cadence, String time) {
        int[] parsedTime = parseTime(time);
        Calendar candidate = Calendar.getInstance();
        candidate.setTimeInMillis(after);
        setTime(candidate, parsedTime);

        if ("daily".equals(cadence)) {
            if (candidate.getTimeInMillis() <= after) candidate.add(Calendar.DAY_OF_MONTH, 1);
        } else if ("weekly".equals(cadence)) {
            int daysUntilSunday =
                    (Calendar.SUNDAY - candidate.get(Calendar.DAY_OF_WEEK) + 7) % 7;
            candidate.add(Calendar.DAY_OF_MONTH, daysUntilSunday);
            setTime(candidate, parsedTime);
            if (candidate.getTimeInMillis() <= after) candidate.add(Calendar.DAY_OF_MONTH, 7);
        } else {
            candidate.set(Calendar.DAY_OF_MONTH, candidate.getActualMaximum(Calendar.DAY_OF_MONTH));
            setTime(candidate, parsedTime);
            if (candidate.getTimeInMillis() <= after) {
                candidate.add(Calendar.MONTH, 1);
                candidate.set(Calendar.DAY_OF_MONTH, candidate.getActualMaximum(Calendar.DAY_OF_MONTH));
                setTime(candidate, parsedTime);
            }
        }
        return candidate;
    }

    private static Period getPeriod(Calendar trigger, String cadence) {
        Calendar start = (Calendar) trigger.clone();
        start.set(Calendar.HOUR_OF_DAY, 0);
        start.set(Calendar.MINUTE, 0);
        start.set(Calendar.SECOND, 0);
        start.set(Calendar.MILLISECOND, 0);

        String key;
        if ("weekly".equals(cadence)) {
            int daysSinceMonday = (start.get(Calendar.DAY_OF_WEEK) + 5) % 7;
            start.add(Calendar.DAY_OF_MONTH, -daysSinceMonday);
            key = dateKey(start);
        } else if ("monthly".equals(cadence)) {
            start.set(Calendar.DAY_OF_MONTH, 1);
            key = String.format(
                    Locale.ROOT, "%04d-%02d", start.get(Calendar.YEAR),
                    start.get(Calendar.MONTH) + 1);
        } else {
            key = dateKey(start);
        }
        return new Period(start.getTimeInMillis(), key);
    }

    private static String dateKey(Calendar calendar) {
        return String.format(
                Locale.ROOT, "%04d-%02d-%02d",
                calendar.get(Calendar.YEAR),
                calendar.get(Calendar.MONTH) + 1,
                calendar.get(Calendar.DAY_OF_MONTH));
    }

    private static void setTime(Calendar calendar, int[] time) {
        calendar.set(Calendar.HOUR_OF_DAY, time[0]);
        calendar.set(Calendar.MINUTE, time[1]);
        calendar.set(Calendar.SECOND, 0);
        calendar.set(Calendar.MILLISECOND, 0);
    }

    private static int[] parseTime(String time) {
        String[] parts = time.split(":");
        return new int[]{Integer.parseInt(parts[0]), Integer.parseInt(parts[1])};
    }

    private static boolean isValidCadence(String cadence) {
        return "daily".equals(cadence)
                || "weekly".equals(cadence)
                || "monthly".equals(cadence);
    }

    private static boolean isValidTime(String time) {
        return time != null && time.matches("^(?:[01]\\d|2[0-3]):[0-5]\\d$");
    }

    private static String toIso(long timestamp) {
        SimpleDateFormat format =
                new SimpleDateFormat("yyyy-MM-dd'T'HH:mm:ss.SSS'Z'", Locale.US);
        format.setTimeZone(TimeZone.getTimeZone("UTC"));
        return format.format(new Date(timestamp));
    }

    private static final class Period {
        final long start;
        final String key;

        Period(long start, String key) {
            this.start = start;
            this.key = key;
        }
    }

    private static final class SummaryValues {
        long income;
        long expense;
        final Map<String, Long> categories = new HashMap<>();
    }
}

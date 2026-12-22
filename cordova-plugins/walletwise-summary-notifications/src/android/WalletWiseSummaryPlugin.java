package id.walletwise.cordova.summaries;

import android.Manifest;
import android.app.Activity;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Build;
import android.provider.Settings;

import org.apache.cordova.CallbackContext;
import org.apache.cordova.CordovaPlugin;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public class WalletWiseSummaryPlugin extends CordovaPlugin {
    private static final String PREFERENCES = "walletwise_summary_notifications";
    private static final String KEY_PENDING_ROUTE = "pending_route";
    private static final String EXTRA_ROUTE = "walletwise_summary_route";
    private static final int NOTIFICATION_PERMISSION_REQUEST = 741103;
    private CallbackContext permissionCallback;

    @Override
    public boolean execute(String action, JSONArray args, CallbackContext callbackContext)
            throws JSONException {
        Context context = cordova.getActivity().getApplicationContext();

        if ("getSettings".equals(action)) {
            callbackContext.success(getSettings(context));
            return true;
        }

        if ("configure".equals(action)) {
            JSONObject settings = args.getJSONObject(0);
            if (!isValidSettings(settings)) {
                callbackContext.error("Pengaturan ringkasan tidak valid.");
                return true;
            }

            SharedPreferences preferences =
                    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
            boolean wasEnabled = preferences.getBoolean("enabled", false);
            String previousCadence = preferences.getString("cadence", "daily");
            boolean enabled = settings.getBoolean("enabled");
            String cadence = settings.getString("cadence");
            String time = settings.getString("time");
            SharedPreferences.Editor editor = preferences.edit()
                    .putBoolean("enabled", enabled)
                    .putString("cadence", cadence)
                    .putString("time", time);
            if (enabled && (!wasEnabled || !cadence.equals(previousCadence))) {
                editor.putLong("last_processed", System.currentTimeMillis());
            }
            if (!editor.commit()) {
                callbackContext.error("Pengaturan ringkasan gagal disimpan.");
                return true;
            }

            try {
                SummaryAlarmReceiver.ensureTables(context);
                if (enabled) {
                    SummaryAlarmReceiver.processDueSummaries(context);
                    SummaryAlarmReceiver.scheduleNext(context);
                } else {
                    SummaryAlarmReceiver.cancel(context);
                }
                callbackContext.success(getScheduleResult(context));
            } catch (Exception error) {
                callbackContext.error("Gagal menjadwalkan ringkasan: " + error.getMessage());
            }
            return true;
        }

        if ("sync".equals(action)) {
            try {
                SummaryAlarmReceiver.ensureTables(context);
                SummaryAlarmReceiver.processDueSummaries(context);
                SummaryAlarmReceiver.scheduleNext(context);
                callbackContext.success(getScheduleResult(context));
            } catch (Exception error) {
                callbackContext.error("Gagal memperbarui ringkasan: " + error.getMessage());
            }
            return true;
        }

        if ("requestNotificationPermission".equals(action)) {
            Activity activity = cordova.getActivity();
            if (Build.VERSION.SDK_INT < 33
                    || cordova.hasPermission(Manifest.permission.POST_NOTIFICATIONS)) {
                callbackContext.success(1);
                return true;
            }
            if (permissionCallback != null) {
                callbackContext.error("Permintaan izin notifikasi sedang berlangsung.");
                return true;
            }
            permissionCallback = callbackContext;
            cordova.requestPermission(
                    this, NOTIFICATION_PERMISSION_REQUEST, Manifest.permission.POST_NOTIFICATIONS);
            return true;
        }

        if ("openAlarmSettings".equals(action)) {
            if (Build.VERSION.SDK_INT < 31) {
                callbackContext.success();
                return true;
            }
            Intent intent = new Intent(
                    Settings.ACTION_REQUEST_SCHEDULE_EXACT_ALARM,
                    Uri.parse("package:" + cordova.getActivity().getPackageName()));
            cordova.getActivity().startActivity(intent);
            callbackContext.success();
            return true;
        }

        if ("openNotificationSettings".equals(action)) {
            Activity activity = cordova.getActivity();
            Intent intent;
            if (Build.VERSION.SDK_INT >= 26) {
                intent = new Intent(Settings.ACTION_APP_NOTIFICATION_SETTINGS)
                        .putExtra(Settings.EXTRA_APP_PACKAGE, activity.getPackageName());
            } else {
                intent = new Intent(
                        Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                        Uri.parse("package:" + activity.getPackageName()));
            }
            activity.startActivity(intent);
            callbackContext.success();
            return true;
        }

        if ("consumePendingRoute".equals(action)) {
            Activity activity = cordova.getActivity();
            SharedPreferences preferences =
                    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
            String route = preferences.getString(KEY_PENDING_ROUTE, null);
            Intent launchIntent = activity.getIntent();
            if (route == null && launchIntent != null) {
                route = launchIntent.getStringExtra(EXTRA_ROUTE);
            }
            if (route != null) {
                if (!preferences.edit().remove(KEY_PENDING_ROUTE).commit()) {
                    callbackContext.error("Rute notifikasi gagal dibersihkan.");
                    return true;
                }
                if (launchIntent != null) launchIntent.removeExtra(EXTRA_ROUTE);
            }
            callbackContext.success(route == null ? "" : route);
            return true;
        }

        return false;
    }

    @Override
    public void onRequestPermissionResult(
            int requestCode, String[] permissions, int[] grantResults) throws JSONException {
        super.onRequestPermissionResult(requestCode, permissions, grantResults);
        if (requestCode != NOTIFICATION_PERMISSION_REQUEST || permissionCallback == null) return;

        boolean granted = grantResults.length > 0
                && grantResults[0] == android.content.pm.PackageManager.PERMISSION_GRANTED;
        permissionCallback.success(granted ? 1 : 0);
        permissionCallback = null;
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent == null) return;
        String route = intent.getStringExtra(EXTRA_ROUTE);
        if (route == null) return;

        Context context = cordova.getActivity().getApplicationContext();
        context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_PENDING_ROUTE, route)
                .apply();
    }

    private static JSONObject getSettings(Context context) throws JSONException {
        SharedPreferences preferences =
                context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        JSONObject settings = new JSONObject();
        settings.put("enabled", preferences.getBoolean("enabled", false));
        settings.put("cadence", preferences.getString("cadence", "weekly"));
        settings.put("time", preferences.getString("time", "20:00"));
        return settings;
    }

    private static JSONObject getScheduleResult(Context context) throws JSONException {
        JSONObject result = getSettings(context);
        result.put("exactAlarmAvailable", SummaryAlarmReceiver.canScheduleExactAlarms(context));
        result.put("notificationsEnabled", SummaryAlarmReceiver.canPostNotifications(context));
        return result;
    }

    private static boolean isValidSettings(JSONObject settings) {
        String cadence = settings.optString("cadence", "");
        String time = settings.optString("time", "");
        return settings.has("enabled")
                && (cadence.equals("daily") || cadence.equals("weekly") || cadence.equals("monthly"))
                && time.matches("^(?:[01]\\d|2[0-3]):[0-5]\\d$");
    }
}

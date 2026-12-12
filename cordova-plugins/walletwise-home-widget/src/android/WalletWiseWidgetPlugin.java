package id.walletwise.cordova.widget;

import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.util.Log;

import org.apache.cordova.CallbackContext;
import org.apache.cordova.CordovaPlugin;
import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

public class WalletWiseWidgetPlugin extends CordovaPlugin {
    private static final String TAG = "WalletWiseWidget";
    private static final String PREFERENCES = "walletwise_home_widget";
    private static final String KEY_SUMMARY = "summary";
    private static final String KEY_PENDING_ROUTE = "pending_route";
    private static final String EXTRA_ROUTE = "walletwise_widget_route";

    @Override
    public boolean execute(String action, JSONArray args, CallbackContext callbackContext)
            throws JSONException {
        if ("updateSummary".equals(action)) {
            JSONObject summary = args.getJSONObject(0);
            if (!(summary.opt("wallets") instanceof JSONArray)) {
                callbackContext.error("Data ringkasan widget tidak valid.");
                return true;
            }

            Context context = cordova.getActivity().getApplicationContext();
            SharedPreferences preferences =
                    context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
            boolean saved = preferences.edit()
                    .putString(KEY_SUMMARY, summary.toString())
                    .commit();
            if (!saved) {
                callbackContext.error("Ringkasan widget gagal disimpan.");
                return true;
            }

            WalletWiseWidgetProvider.updateWidgets(context);
            callbackContext.success();
            return true;
        }

        if ("consumePendingRoute".equals(action)) {
            Intent launchIntent = cordova.getActivity().getIntent();
            SharedPreferences preferences = cordova.getActivity()
                    .getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
            String route = preferences.getString(KEY_PENDING_ROUTE, null);
            if (route == null && launchIntent != null) {
                route = launchIntent.getStringExtra(EXTRA_ROUTE);
            }

            if (route != null) {
                boolean cleared = preferences.edit().remove(KEY_PENDING_ROUTE).commit();
                if (!cleared) {
                    callbackContext.error("Rute widget gagal dibersihkan.");
                    return true;
                }
                if (launchIntent != null) {
                    launchIntent.removeExtra(EXTRA_ROUTE);
                }
            }
            callbackContext.success(route == null ? "" : route);
            return true;
        }

        return false;
    }

    @Override
    public void onNewIntent(Intent intent) {
        super.onNewIntent(intent);
        if (intent == null) return;

        String route = intent.getStringExtra(EXTRA_ROUTE);
        if (route == null) return;

        Context context = cordova.getActivity().getApplicationContext();
        boolean saved = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE)
                .edit()
                .putString(KEY_PENDING_ROUTE, route)
                .commit();
        if (!saved) {
            Log.e(TAG, "Rute dari widget gagal disimpan.");
        }
    }
}

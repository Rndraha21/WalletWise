package id.walletwise.cordova.widget;

import android.app.Activity;
import android.app.AlertDialog;
import android.content.Context;
import android.content.SharedPreferences;
import android.os.Bundle;
import android.util.Log;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.util.ArrayList;
import java.util.List;

public class WalletWiseWidgetPickerActivity extends Activity {
    private static final String TAG = "WalletWiseWidget";
    private static final String PREFERENCES = "walletwise_home_widget";
    private static final String KEY_SUMMARY = "summary";
    private static final String KEY_SELECTED_WALLET = "selected_wallet";

    @Override
    protected void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);

        SharedPreferences preferences =
                getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        String rawSummary = preferences.getString(KEY_SUMMARY, null);
        List<String> walletIds = new ArrayList<>();
        List<String> labels = new ArrayList<>();
        walletIds.add("");
        labels.add("Semua Dompet");

        try {
            if (rawSummary != null) {
                JSONArray wallets = new JSONObject(rawSummary).optJSONArray("wallets");
                if (wallets != null) {
                    for (int i = 0; i < wallets.length(); i++) {
                        JSONObject wallet = wallets.optJSONObject(i);
                        if (wallet == null) continue;
                        walletIds.add(wallet.optString("id", ""));
                        labels.add(wallet.optString("name", "Dompet"));
                    }
                }
            }
        } catch (JSONException error) {
            Log.e(TAG, "Daftar dompet widget tidak dapat dibaca.", error);
        }

        String[] options = labels.toArray(new String[0]);
        new AlertDialog.Builder(this)
                .setTitle("Tampilkan saldo")
                .setItems(options, (dialog, index) -> {
                    boolean saved = preferences.edit()
                            .putString(KEY_SELECTED_WALLET, walletIds.get(index))
                            .commit();
                    if (!saved) {
                        Log.e(TAG, "Pilihan dompet widget gagal disimpan.");
                    } else {
                        WalletWiseWidgetProvider.updateWidgets(this);
                    }
                    finish();
                })
                .setOnCancelListener(dialog -> finish())
                .setOnDismissListener(dialog -> finish())
                .show();
    }
}

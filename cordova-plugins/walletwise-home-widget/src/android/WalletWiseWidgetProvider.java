package id.walletwise.cordova.widget;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.net.Uri;
import android.os.Bundle;
import android.util.Log;
import android.view.View;
import android.widget.RemoteViews;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

import java.text.NumberFormat;
import java.util.Locale;

public class WalletWiseWidgetProvider extends AppWidgetProvider {

    private static final String TAG = "WalletWiseWidget";
    private static final String PREFERENCES = "walletwise_home_widget";
    private static final String KEY_SUMMARY = "summary";
    private static final String KEY_SELECTED_WALLET = "selected_wallet";
    private static final String KEY_SHOW_AMOUNTS = "show_amounts";
    private static final String ACTION_TOGGLE_VISIBILITY
            = "id.walletwise.cordova.widget.TOGGLE_VISIBILITY";
    private static final String EXTRA_ROUTE = "walletwise_widget_route";
    private static final String HIDDEN_AMOUNT = "••••••";

    @Override
    public void onUpdate(
            Context context,
            AppWidgetManager appWidgetManager,
            int[] appWidgetIds
    ) {
        for (int appWidgetId : appWidgetIds) {
            updateWidget(context, appWidgetManager, appWidgetId);
        }
    }

    @Override
    public void onAppWidgetOptionsChanged(
            Context context,
            AppWidgetManager appWidgetManager,
            int appWidgetId,
            Bundle newOptions
    ) {
        super.onAppWidgetOptionsChanged(context, appWidgetManager, appWidgetId, newOptions);
        updateWidget(context, appWidgetManager, appWidgetId);
    }

    @Override
    public void onReceive(Context context, Intent intent) {
        super.onReceive(context, intent);
        if (intent == null || !ACTION_TOGGLE_VISIBILITY.equals(intent.getAction())) {
            return;
        }

        SharedPreferences preferences
                = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        boolean showAmounts = preferences.getBoolean(KEY_SHOW_AMOUNTS, true);
        if (!preferences.edit().putBoolean(KEY_SHOW_AMOUNTS, !showAmounts).commit()) {
            Log.e(TAG, "Preferensi privasi widget gagal disimpan.");
            return;
        }
        updateWidgets(context);
    }

    static void updateWidgets(Context context) {
        AppWidgetManager manager = AppWidgetManager.getInstance(context);
        ComponentName component = new ComponentName(context, WalletWiseWidgetProvider.class);
        int[] appWidgetIds = manager.getAppWidgetIds(component);
        for (int appWidgetId : appWidgetIds) {
            updateWidget(context, manager, appWidgetId);
        }
    }

    private static void updateWidget(
            Context context,
            AppWidgetManager manager,
            int appWidgetId
    ) {
        SharedPreferences preferences
                = context.getSharedPreferences(PREFERENCES, Context.MODE_PRIVATE);
        String rawSummary = preferences.getString(KEY_SUMMARY, null);
        boolean showAmounts = preferences.getBoolean(KEY_SHOW_AMOUNTS, true);
        String selectedWalletId = preferences.getString(KEY_SELECTED_WALLET, "");
        JSONObject selectedWallet = findWallet(rawSummary, selectedWalletId);

        if (!selectedWalletId.isEmpty() && selectedWallet == null) {
            selectedWalletId = "";
            preferences.edit().putString(KEY_SELECTED_WALLET, "").apply();
        }

        int layoutId = resourceId(context, "walletwise_widget", "layout");
        RemoteViews views = new RemoteViews(context.getPackageName(), layoutId);
        applyResponsiveSpacing(context, manager, appWidgetId, views);

        if (rawSummary == null) {
            showNotReady(context, views);
            manager.updateAppWidget(appWidgetId, views);
            return;
        }

        try {
            JSONArray wallets = new JSONObject(rawSummary).optJSONArray("wallets");
            if (wallets == null) {
                showNotReady(context, views);
                manager.updateAppWidget(appWidgetId, views);
                return;
            }

            views.setViewVisibility(
                    resourceId(context, "widget_not_ready", "id"), View.GONE);
            views.setViewVisibility(
                    resourceId(context, "widget_total_header", "id"),
                    selectedWallet == null ? View.VISIBLE : View.GONE);
            views.setViewVisibility(
                    resourceId(context, "widget_wallet_header", "id"),
                    selectedWallet == null ? View.GONE : View.VISIBLE);
            views.setViewVisibility(
                    resourceId(context, "widget_balance", "id"), View.VISIBLE);
            views.setViewVisibility(
                    resourceId(context, "widget_balance_caption", "id"), View.VISIBLE);
            views.setViewVisibility(
                    resourceId(context, "widget_heading", "id"),
                    selectedWallet == null ? View.GONE : View.VISIBLE);
            views.setViewVisibility(
                    resourceId(context, "widget_summary_group", "id"),
                    selectedWallet == null ? View.VISIBLE : View.GONE);
            views.setViewVisibility(
                    resourceId(context, "widget_summary_stats", "id"), View.VISIBLE);
            views.setViewVisibility(
                    resourceId(context, "widget_wallet_actions", "id"),
                    selectedWallet == null ? View.GONE : View.VISIBLE);
            setText(context, views, "widget_income_label", "Pemasukan");
            setText(context, views, "widget_expense_label", "Pengeluaran");

            if (selectedWallet == null) {
                long balance = 0;
                long income = 0;
                long expense = 0;
                for (int i = 0; i < wallets.length(); i++) {
                    JSONObject wallet = wallets.optJSONObject(i);
                    if (wallet == null) {
                        continue;
                    }
                    balance += wallet.optLong("balance");
                    income += wallet.optLong("income");
                    expense += wallet.optLong("expense");
                }

                setText(context, views, "widget_heading", "");
                setText(context, views, "widget_balance_caption", "Total saldo");
                setText(context, views, "widget_selector", "Semua Dompet  ▾");
                setAmount(context, views, "widget_balance", balance, showAmounts);
                setAmount(context, views, "widget_income", income, showAmounts);
                setAmount(context, views, "widget_expense", expense, showAmounts);
                setText(context, views, "widget_primary_action", "Tambah Transaksi");
                setPendingIntent(context, views, appWidgetId,
                        "widget_primary_action", "/add", false);
                setPendingIntent(context, views, appWidgetId, "widget_root", "/", false);
            } else {
                String walletId = selectedWallet.optString("id", "");
                String walletName = selectedWallet.optString("name", "Dompet").trim();
                if (walletName.isEmpty()) {
                    walletName = "Dompet";
                }
                String walletType = selectedWallet.optString("type", "cash");
                String typeLabel = getWalletTypeLabel(walletType);
                String accountNumber
                        = selectedWallet.optString("accountNumber", "").trim();
                boolean hasAccountNumber = !accountNumber.isEmpty()
                        && !"null".equalsIgnoreCase(accountNumber);
                boolean showAccountNumber = !"cash".equals(walletType)
                        && hasAccountNumber;

                String selectorLabel = walletName.equalsIgnoreCase(typeLabel)
                        ? walletName
                        : typeLabel + " " + walletName;
                setText(context, views, "widget_wallet_selector",
                        selectorLabel + "  ▾");
                setText(context, views, "widget_account_label",
                        "bank".equals(walletType) ? "No. Rekening" : "No. HP");
                if (showAccountNumber) {
                    setText(context, views, "widget_account_number", accountNumber);
                }
                views.setViewVisibility(
                        resourceId(context, "widget_account_info", "id"),
                        showAccountNumber ? View.VISIBLE : View.GONE);
                setText(context, views, "widget_balance_caption", "Saldo saat ini");
                setAmount(context, views, "widget_balance",
                        selectedWallet.optLong("balance"), showAmounts);
                setAmount(context, views, "widget_income",
                        selectedWallet.optLong("income"), showAmounts);
                setAmount(context, views, "widget_expense",
                        selectedWallet.optLong("expense"), showAmounts);
                setText(context, views, "widget_wallet_add", "Tambah Transaksi");
                setText(context, views, "widget_wallet_detail", "Detail  ›");
                setPendingIntent(context, views, appWidgetId, "widget_wallet_add",
                        "/add", false);
                setPendingIntent(context, views, appWidgetId, "widget_wallet_detail",
                        "/detail/" + Uri.encode(walletId), false);
                setPendingIntent(context, views, appWidgetId, "widget_root",
                        "/wallets?walletId=" + Uri.encode(walletId), false);
            }

            setPendingIntent(context, views, appWidgetId, "widget_selector", null, true);
            setPendingIntent(
                    context, views, appWidgetId, "widget_wallet_selector", null, true);
            int visibilityId = resourceId(context, "widget_visibility", "id");
            int walletVisibilityId
                    = resourceId(context, "widget_wallet_visibility", "id");
            int visibilityDrawableId = resourceId(
                    context, showAmounts ? "widget_eye" : "widget_eye_off", "drawable");
            views.setImageViewResource(
                    visibilityId, visibilityDrawableId);
            views.setImageViewResource(walletVisibilityId, visibilityDrawableId);
            Intent visibilityIntent = new Intent(context, WalletWiseWidgetProvider.class);
            visibilityIntent.setAction(ACTION_TOGGLE_VISIBILITY);
            visibilityIntent.setData(Uri.parse("walletwise://widget/visibility/" + appWidgetId));
            views.setOnClickPendingIntent(
                    visibilityId,
                    PendingIntent.getBroadcast(
                            context,
                            appWidgetId,
                            visibilityIntent,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            views.setOnClickPendingIntent(
                    walletVisibilityId,
                    PendingIntent.getBroadcast(
                            context,
                            appWidgetId + 1,
                            visibilityIntent,
                            PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE));
            manager.updateAppWidget(appWidgetId, views);
        } catch (JSONException error) {
            Log.e(TAG, "Ringkasan widget tidak dapat dibaca.", error);
            showNotReady(context, views);
            manager.updateAppWidget(appWidgetId, views);
        }
    }

    private static JSONObject findWallet(String rawSummary, String walletId) {
        if (rawSummary == null || walletId.isEmpty()) {
            return null;
        }
        try {
            JSONArray wallets = new JSONObject(rawSummary).optJSONArray("wallets");
            if (wallets == null) {
                return null;
            }
            for (int i = 0; i < wallets.length(); i++) {
                JSONObject wallet = wallets.optJSONObject(i);
                if (wallet != null && walletId.equals(wallet.optString("id"))) {
                    return wallet;
                }
            }
        } catch (JSONException error) {
            Log.e(TAG, "Data dompet untuk widget tidak dapat dibaca.", error);
        }
        return null;
    }

    private static void showNotReady(Context context, RemoteViews views) {
        setText(context, views, "widget_heading", "Wallet Wise");
        views.setViewVisibility(
                resourceId(context, "widget_total_header", "id"), View.VISIBLE);
        views.setViewVisibility(
                resourceId(context, "widget_wallet_header", "id"), View.GONE);
        setText(context, views, "widget_balance_caption", "");
        views.setViewVisibility(
                resourceId(context, "widget_balance_caption", "id"), View.GONE);
        setText(context, views, "widget_selector", "Semua Dompet  ▾");
        views.setViewVisibility(
                resourceId(context, "widget_balance", "id"), View.GONE);
        views.setViewVisibility(
                resourceId(context, "widget_summary_group", "id"), View.GONE);
        views.setViewVisibility(
                resourceId(context, "widget_summary_stats", "id"), View.GONE);
        views.setViewVisibility(
                resourceId(context, "widget_wallet_actions", "id"), View.GONE);
        views.setViewVisibility(
                resourceId(context, "widget_not_ready", "id"), View.VISIBLE);
    }

    private static void applyResponsiveSpacing(
            Context context,
            AppWidgetManager manager,
            int appWidgetId,
            RemoteViews views
    ) {
        Bundle options = manager.getAppWidgetOptions(appWidgetId);
        int availableHeight = options.getInt(
                AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT, 0);
        boolean compact = availableHeight < 225;
        boolean expanded = availableHeight >= 245;
        int rootVerticalPadding = dpToPx(
                context, compact ? 6 : expanded ? 14 : 8);
        int horizontalPadding = dpToPx(context, 14);
        int cardHorizontalPadding = dpToPx(context, 8);
        int cardVerticalPadding = dpToPx(
                context, compact ? 7 : expanded ? 10 : 8);

        views.setViewPadding(
                resourceId(context, "widget_root", "id"),
                horizontalPadding,
                rootVerticalPadding,
                horizontalPadding,
                rootVerticalPadding);
        views.setViewPadding(
                resourceId(context, "widget_income_card", "id"),
                cardHorizontalPadding,
                cardVerticalPadding,
                cardHorizontalPadding,
                cardVerticalPadding);
        views.setViewPadding(
                resourceId(context, "widget_expense_card", "id"),
                cardHorizontalPadding,
                cardVerticalPadding,
                cardHorizontalPadding,
                cardVerticalPadding);
    }

    private static int dpToPx(Context context, int dp) {
        return Math.round(dp * context.getResources().getDisplayMetrics().density);
    }

    private static void setAmount(
            Context context,
            RemoteViews views,
            String viewName,
            long amount,
            boolean showAmounts
    ) {
        setText(context, views, viewName,
                showAmounts ? formatRupiah(amount) : HIDDEN_AMOUNT);
    }

    private static String formatRupiah(long amount) {
        NumberFormat formatter = NumberFormat.getIntegerInstance(new Locale("id", "ID"));
        return "Rp " + formatter.format(amount);
    }

    private static void setText(
            Context context,
            RemoteViews views,
            String viewName,
            String text
    ) {
        views.setTextViewText(resourceId(context, viewName, "id"), text);
    }

    private static String getWalletTypeLabel(String type) {
        switch (type) {
            case "bank":
                return "Bank";
            case "ewallet":
                return "E-Wallet";
            default:
                return "Tunai";
        }
    }

    private static int resourceId(Context context, String name, String type) {
        return context.getResources().getIdentifier(name, type, context.getPackageName());
    }

    private static void setPendingIntent(
            Context context,
            RemoteViews views,
            int appWidgetId,
            String viewName,
            String route,
            boolean openPicker
    ) {
        Intent intent;
        PendingIntent pendingIntent;
        if (openPicker) {
            intent = new Intent(context, WalletWiseWidgetPickerActivity.class);
            intent.setData(Uri.parse("walletwise://widget/select/" + appWidgetId));
            pendingIntent = PendingIntent.getActivity(
                    context,
                    appWidgetId + 1000,
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        } else {
            intent = context.getPackageManager()
                    .getLaunchIntentForPackage(context.getPackageName());
            if (intent == null) {
                Log.e(TAG, "Activity utama WalletWise tidak ditemukan.");
                return;
            }
            intent.putExtra(EXTRA_ROUTE, route);
            intent.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK
                    | Intent.FLAG_ACTIVITY_CLEAR_TOP
                    | Intent.FLAG_ACTIVITY_SINGLE_TOP);
            intent.setData(Uri.parse("walletwise://widget/open/" + appWidgetId
                    + "/" + viewName));
            pendingIntent = PendingIntent.getActivity(
                    context,
                    appWidgetId + viewName.hashCode(),
                    intent,
                    PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        }

        views.setOnClickPendingIntent(resourceId(context, viewName, "id"), pendingIntent);
    }
}

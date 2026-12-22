package id.walletwise.cordova.summaries;

import android.content.BroadcastReceiver;
import android.content.Context;
import android.content.Intent;

public class SummaryBootReceiver extends BroadcastReceiver {
    @Override
    public void onReceive(Context context, Intent intent) {
        if (intent == null) return;
        SummaryAlarmReceiver.reconcileAsync(context.getApplicationContext());
    }
}

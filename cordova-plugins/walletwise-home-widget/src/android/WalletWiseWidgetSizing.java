package id.walletwise.cordova.widget;

import android.appwidget.AppWidgetManager;
import android.content.Context;
import android.content.res.Configuration;
import android.os.Bundle;

/**
 * Menentukan elemen mana yang muat berdasarkan TINGGI widget saat ini (dp).
 * Angka = tinggi konten di res/layout/walletwise_widget.xml + toleransi ~6dp.
 * Kalau padding / tinggi elemen di layout diubah, hitung ulang angka ini.
 *
 * Urutan prioritas (sama untuk mode Semua Dompet dan Dompet tertentu): inti
 * (header + caption + saldo) = 118dp -> selalu tampil + stat Pemasukan |
 * Pengeluaran = 180dp -> H_STATS + baris aksi (tombol) = 232dp -> H_ACTIONS
 * (250 = 232 + buffer)
 */
public final class WalletWiseWidgetSizing {

    private static final int H_STATS = 186;
    // Konten butuh 232dp (+ buffer). Default widget = 2 baris (lihat walletwise_widget_info.xml),
    // jadi tombol baru muncul setelah user menarik widget lebih tinggi.
    // Tinggi 1 baris beda per launcher (Pixel ~110-120dp, lainnya bisa ~70dp), makanya angka dp ini
    // dicek lewat log "heightDp=" di provider.
    private static final int H_ACTIONS = 250;
    private static final int H_FALLBACK = 200; // kalau launcher nggak ngasih ukuran

    private WalletWiseWidgetSizing() {
    }

    public static int heightDp(Context context, Bundle options) {
        boolean portrait = context.getResources().getConfiguration().orientation
                == Configuration.ORIENTATION_PORTRAIT;
        // Portrait: tinggi widget = MAX_HEIGHT. Landscape: tinggi widget = MIN_HEIGHT.
        String key = portrait
                ? AppWidgetManager.OPTION_APPWIDGET_MAX_HEIGHT
                : AppWidgetManager.OPTION_APPWIDGET_MIN_HEIGHT;
        int h = options == null ? 0 : options.getInt(key, 0);
        return h > 0 ? h : H_FALLBACK;
    }

    public static boolean showStats(int h) {
        return h >= H_STATS;
    }

    public static boolean showActions(int h) {
        return h >= H_ACTIONS;
    }
}

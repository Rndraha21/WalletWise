package id.walletwise.cordova.systembars;

import android.app.Activity;
import android.content.res.Configuration;
import android.graphics.Color;
import android.os.Build;
import android.view.View;
import android.view.ViewParent;
import android.view.Window;
import android.view.WindowInsetsController;
import android.view.WindowManager;
import android.widget.FrameLayout;
import org.apache.cordova.CallbackContext;
import org.apache.cordova.CordovaPlugin;
import org.apache.cordova.PluginResult;
import org.json.JSONArray;
import org.json.JSONException;

public class WalletWiseSystemBars extends CordovaPlugin {
    private Integer lastColor;
    private boolean lastIsDark;

    @Override
    public void onResume(boolean multitasking) {
        super.onResume(multitasking);
        reapplyLastColors();
    }

    @Override
    public void onConfigurationChanged(Configuration newConfig) {
        super.onConfigurationChanged(newConfig);
        reapplyLastColors();
    }

    @Override
    public Object onMessage(String id, Object data) {
        if ("updateSystemBars".equals(id)) {
            reapplyLastColors();
        }
        return null;
    }

    @Override
    public boolean execute(String action, JSONArray args, CallbackContext callbackContext)
            throws JSONException {
        if ("getSystemTheme".equals(action)) {
            boolean isDark = (cordova.getActivity().getResources().getConfiguration().uiMode
                    & Configuration.UI_MODE_NIGHT_MASK) == Configuration.UI_MODE_NIGHT_YES;
            callbackContext.sendPluginResult(
                    new PluginResult(PluginResult.Status.OK, isDark));
            return true;
        }

        if (!"setColors".equals(action)) {
            return false;
        }

        final int color;
        final boolean isDark;
        try {
            color = Color.parseColor(args.getString(0));
            isDark = args.getBoolean(1);
        } catch (IllegalArgumentException | JSONException error) {
            callbackContext.error("Invalid system bar color settings.");
            return true;
        }

        cordova.getActivity().runOnUiThread(() -> {
            try {
                applyColors(cordova.getActivity(), color, isDark);
                callbackContext.success();
            } catch (RuntimeException error) {
                callbackContext.error(error.getMessage());
            }
        });
        return true;
    }

    private void applyColors(Activity activity, int color, boolean isDark) {
        lastColor = color;
        lastIsDark = isDark;

        Window window = activity.getWindow();
        window.clearFlags(
                WindowManager.LayoutParams.FLAG_TRANSLUCENT_STATUS
                        | WindowManager.LayoutParams.FLAG_TRANSLUCENT_NAVIGATION);
        window.addFlags(WindowManager.LayoutParams.FLAG_DRAWS_SYSTEM_BAR_BACKGROUNDS);
        window.setStatusBarColor(color);
        window.setNavigationBarColor(color);

        View content = activity.findViewById(android.R.id.content);
        if (content != null) {
            content.setBackgroundColor(color);
        }

        View statusBar = findStatusBarView();
        if (statusBar != null) {
            statusBar.setBackgroundColor(color);
        }

        if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
            WindowInsetsController controller = window.getInsetsController();
            if (controller != null) {
                int statusAppearance = WindowInsetsController.APPEARANCE_LIGHT_STATUS_BARS;
                int navigationAppearance = WindowInsetsController.APPEARANCE_LIGHT_NAVIGATION_BARS;
                controller.setSystemBarsAppearance(
                        isDark ? 0 : statusAppearance,
                        statusAppearance);
                controller.setSystemBarsAppearance(
                        isDark ? 0 : navigationAppearance,
                        navigationAppearance);
            }
        } else {
            View decor = window.getDecorView();
            int flags = decor.getSystemUiVisibility();
            int lightStatusFlag = View.SYSTEM_UI_FLAG_LIGHT_STATUS_BAR;
            int lightNavigationFlag = View.SYSTEM_UI_FLAG_LIGHT_NAVIGATION_BAR;
            if (isDark) {
                flags &= ~(lightStatusFlag | lightNavigationFlag);
            } else {
                flags |= lightStatusFlag | lightNavigationFlag;
            }
            decor.setSystemUiVisibility(flags);
        }
    }

    private void reapplyLastColors() {
        if (lastColor == null || cordova.getActivity() == null) {
            return;
        }

        int color = lastColor;
        boolean isDark = lastIsDark;
        View decor = cordova.getActivity().getWindow().getDecorView();
        decor.post(() -> applyColors(cordova.getActivity(), color, isDark));
    }

    private View findStatusBarView() {
        if (webView == null || webView.getView() == null) {
            return null;
        }

        ViewParent parent = webView.getView().getParent();
        if (!(parent instanceof FrameLayout)) {
            return null;
        }

        FrameLayout root = (FrameLayout) parent;
        for (int i = 0; i < root.getChildCount(); i++) {
            View child = root.getChildAt(i);
            if ("statusBarView".equals(child.getTag())) {
                return child;
            }
        }
        return null;
    }
}

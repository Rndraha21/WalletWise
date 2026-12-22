var exec = require("cordova/exec");

module.exports = {
  getSettings: function (success, error) {
    exec(success, error, "WalletWiseSummaryNotifications", "getSettings", []);
  },
  configure: function (settings, success, error) {
    exec(success, error, "WalletWiseSummaryNotifications", "configure", [
      settings,
    ]);
  },
  sync: function (success, error) {
    exec(success, error, "WalletWiseSummaryNotifications", "sync", []);
  },
  requestNotificationPermission: function (success, error) {
    exec(
      success,
      error,
      "WalletWiseSummaryNotifications",
      "requestNotificationPermission",
      [],
    );
  },
  openAlarmSettings: function (success, error) {
    exec(
      success,
      error,
      "WalletWiseSummaryNotifications",
      "openAlarmSettings",
      [],
    );
  },
  openNotificationSettings: function (success, error) {
    exec(
      success,
      error,
      "WalletWiseSummaryNotifications",
      "openNotificationSettings",
      [],
    );
  },
  consumePendingRoute: function (success, error) {
    exec(
      success,
      error,
      "WalletWiseSummaryNotifications",
      "consumePendingRoute",
      [],
    );
  },
};

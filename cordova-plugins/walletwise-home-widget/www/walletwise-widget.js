var exec = require("cordova/exec");

module.exports = {
  updateSummary: function (summary, success, error) {
    exec(success, error, "WalletWiseWidget", "updateSummary", [summary]);
  },
  consumePendingRoute: function (success, error) {
    exec(success, error, "WalletWiseWidget", "consumePendingRoute", []);
  },
};

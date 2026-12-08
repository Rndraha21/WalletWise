var exec = require("cordova/exec");

module.exports = {
  setColors: function (color, isDark) {
    exec(
      null,
      function (error) {
        console.error("Gagal memperbarui system bars:", error);
      },
      "WalletWiseSystemBars",
      "setColors",
      [color, isDark],
    );
  },
  getSystemTheme: function (success, error) {
    exec(
      success,
      error,
      "WalletWiseSystemBars",
      "getSystemTheme",
      [],
    );
  },
};

import { HashRouter, Route, Routes, useLocation } from "react-router-dom";
import { MobileLayout } from "./layouts/MobileLayout";
import { HomePage } from "./pages/HomePage";
import { TransactionsPage } from "./pages/TransactionPage";
import { AddTransactionPage } from "./pages/AddTransactionPage";
import { WalletsPage } from "./pages/WalletsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { OnboardingFlow } from "./components/OnboardingFlow";
import { useOnboarding } from "./hooks/useOnboarding";
import { ReceiptPage } from "./pages/ReceiptPage";
import { useEffect } from "react";
import { WalletDetailPage } from "./pages/WalletDetailPage";
import { AddWalletPage } from "./pages/AddWalletPage";
import { DebtsPage } from "./pages/DebtsPage";
import { AddDebtPage } from "./pages/AddDebtPage";

function ScrollToTop() {
  const { pathname } = useLocation();

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [pathname]);

  return null;
}

export function App() {
  const {
    hasCompleted,
    profile,
    startWithProfile,
    isTourActive,
    finishOnboardingTour,
  } = useOnboarding();

  if (!hasCompleted && !isTourActive) {
    return <OnboardingFlow onComplete={startWithProfile} />;
  }

  const swipePages = {
    "/": (
      <HomePage
        profile={profile ?? { name: "Kamu", avatar: null }}
        runTour={isTourActive}
        onFinishTour={finishOnboardingTour}
      />
    ),
    "/transactions": <TransactionsPage profile={profile!} />,
    "/wallets": <WalletsPage />,
    "/debts": <DebtsPage />,
  };

  return (
    <HashRouter>
      <ScrollToTop />
      <Routes>
        <Route element={<MobileLayout swipePages={swipePages} />}>
          <Route path="/" element={swipePages["/"]} />
          <Route path="/receipt/:id" element={<ReceiptPage />} />
          <Route path="/detail/:walletId" element={<WalletDetailPage />} />
          <Route path="/transactions" element={swipePages["/transactions"]} />
          <Route path="/add" element={<AddTransactionPage />} />
          <Route path="/wallets" element={swipePages["/wallets"]} />
          <Route path="/add-wallet" element={<AddWalletPage />} />
          <Route path="/debts" element={swipePages["/debts"]} />
          <Route path="/debts/:debtId/edit" element={<AddDebtPage />} />
          <Route path="/debts/new" element={<AddDebtPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Route>
      </Routes>
    </HashRouter>
  );
}

export default App;

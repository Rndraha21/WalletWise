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
import { BudgetPage } from "./pages/BudgetPage";
import { AddBudgetPage } from "./pages/AddBudgetPage";
import { CustomCategoriesPage } from "./pages/CustomCategoriesPage";
import { AppUpdateGate } from "./components/AppUpdateSheet";
import { TransactionSummaryHistoryPage } from "./pages/TransactionSummaryHistoryPage";
import { TransactionSummaryDetailPage } from "./pages/TransactionSummaryDetailPage";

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

  return (
    <>
      <AppUpdateGate />
      <HashRouter>
        <ScrollToTop />
        <Routes>
          <Route element={<MobileLayout />}>
            <Route
              path="/"
              element={
                <HomePage
                  profile={profile ?? { name: "Kamu", avatar: null }}
                  runTour={isTourActive}
                  onFinishTour={finishOnboardingTour}
                />
              }
            />
            <Route path="/receipt/:id" element={<ReceiptPage />} />
            <Route
              path="/notifications"
              element={<TransactionSummaryHistoryPage />}
            />
            <Route
              path="/notifications/:id"
              element={<TransactionSummaryDetailPage />}
            />
            <Route path="/detail/:walletId" element={<WalletDetailPage />} />
            <Route
              path="/transactions"
              element={<TransactionsPage profile={profile!} />}
            />
            <Route path="/add" element={<AddTransactionPage />} />
            <Route path="/wallets" element={<WalletsPage />} />
            <Route path="/budget" element={<BudgetPage />} />
            <Route path="/budget/add" element={<AddBudgetPage />} />
            <Route path="/add-wallet" element={<AddWalletPage />} />
            <Route path="/debts" element={<DebtsPage />} />
            <Route path="/debts/new" element={<AddDebtPage />} />
            <Route path="/debts/:id/edit" element={<AddDebtPage />} />
            <Route path="/settings" element={<SettingsPage />} />
            <Route
              path="/settings/categories"
              element={<CustomCategoriesPage />}
            />
          </Route>
        </Routes>
      </HashRouter>
    </>
  );
}

export default App;

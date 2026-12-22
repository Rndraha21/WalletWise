import { useEffect, useMemo, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { Plus } from "lucide-react";

import { BalanceCardSection } from "../section/home/BalanceCard";
import { HeaderSection } from "../section/home/Header";
import { HomeQuickTour, type QuickTourStep } from "../components/HomeQuickTour";

import {
  getAllTransactions,
  getWalletsWithSummary,
  type Transaction,
  type UserProfile,
} from "../db";

import { RecentTransactionsSection } from "../section/home/RecentTransactionsSection";

import {
  getCachedTransactions,
  getCachedWallets,
  setCachedTransactions,
  setCachedWallets,
} from "../utils/dataCache";
import {
  isDebtDisbursementMovement,
  isWalletTransferMovement,
} from "../utils/transactionFormat";
import {
  addTransactionSummariesUpdatedListener,
} from "../utils/summaryNotifications";
import { getUnreadTransactionSummaryCount } from "../db/transactionSummaries";

interface HomePageProps {
  profile: UserProfile;
  runTour: boolean;
  onFinishTour: () => void;
}

export function HomePage({ profile, runTour, onFinishTour }: HomePageProps) {
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    getCachedTransactions(),
  );

  const [balance, setBalance] = useState<number>(() =>
    getCachedWallets().reduce(
      (sum, wallet) => sum + Number(wallet.balance ?? 0),
      0,
    ),
  );

  const [steps, setSteps] = useState<QuickTourStep[]>([]);
  const [unreadSummaryCount, setUnreadSummaryCount] = useState(0);

  const headerRef = useRef<HTMLDivElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    let active = true;

    Promise.all([getAllTransactions(), getWalletsWithSummary()])
      .then(([txs, wallets]) => {
        if (!active) return;

        setCachedTransactions(txs);
        setCachedWallets(wallets);

        setTransactions(txs);

        const totalBalance = wallets.reduce(
          (sum, wallet) => sum + Number(wallet.balance ?? 0),
          0,
        );

        setBalance(totalBalance);
      })
      .catch((err) => {
        console.error("Gagal load data beranda:", err);
      });

    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    let active = true;
    const refreshUnreadCount = () => {
      void getUnreadTransactionSummaryCount()
        .then((count) => {
          if (active) setUnreadSummaryCount(count);
        })
        .catch((error) => {
          console.error("Gagal memuat indikator ringkasan belum dibaca:", error);
        });
    };

    refreshUnreadCount();
    const removeListener =
      addTransactionSummariesUpdatedListener(refreshUnreadCount);
    document.addEventListener("resume", refreshUnreadCount, false);
    return () => {
      active = false;
      removeListener();
      document.removeEventListener("resume", refreshUnreadCount, false);
    };
  }, []);

  // Konfigurasi Quick Tour
  useEffect(() => {
    if (!runTour) return;

    const addButtonEl = document.querySelector<HTMLElement>(
      '[data-tour="add-btn"]',
    );

    const settingsButtonEl = document.querySelector<HTMLElement>(
      '[aria-label="Buka pengaturan"]',
    );

    const notificationsButtonEl = document.querySelector<HTMLElement>(
      '[data-tour="notifications-btn"]',
    );

    const navBarEl = document.querySelector<HTMLElement>(
      '[data-tour="bottom-nav"]',
    );

    const tourItems: QuickTourStep[] = [
      {
        id: "header",
        title: "Sapaan Harian",
        description:
          "Nama profil yang baru Anda set muncul di bagian atas beranda.",
        target: headerRef.current,
      },
      ...(settingsButtonEl
        ? [
            {
              id: "settings",
              title: "Pengaturan",
              description:
                "Tekan avatar di kanan atas untuk membuka halaman pengaturan.",
              target: settingsButtonEl,
            },
          ]
        : []),
      ...(notificationsButtonEl
        ? [
            {
              id: "notifications",
              title: "Riwayat Notifikasi",
              description:
                "Tekan ikon bel untuk melihat ringkasan keuangan dan notifikasi yang belum dibaca.",
              target: notificationsButtonEl,
            },
          ]
        : []),
      {
        id: "balance",
        title: "Kartu Saldo & Arus Kas",
        description:
          "Pantau total saldo, pemasukan, dan pengeluaran dari seluruh wallet.",
        target: cardRef.current,
      },
      ...(addButtonEl
        ? [
            {
              id: "add",
              title: "Tambah Transaksi Baru",
              description:
                "Tekan tombol utama ini tiap kali ada pemasukan atau pengeluaran.",
              target: addButtonEl,
            },
          ]
        : []),
      ...(navBarEl
        ? [
            {
              id: "nav",
              title: "Menu Navigasi Bawah",
              description: "Klik navigasi di bawah buat pindah halaman.",
              target: navBarEl,
            },
          ]
        : []),
    ].filter((item) => item.target !== null);

    setSteps(tourItems);
  }, [runTour]);

  const recentTransactions = useMemo(
    () =>
      transactions.filter(
        (transaction) => !isWalletTransferMovement(transaction),
      ),
    [transactions],
  );
  const cashflowTransactions = useMemo(
    () =>
      recentTransactions.filter(
        (transaction) => !isDebtDisbursementMovement(transaction),
      ),
    [recentTransactions],
  );

  // Hitung total pemasukan
  const income = cashflowTransactions
    .filter((transaction) => transaction.type === "income")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  // Hitung total pengeluaran
  const expense = cashflowTransactions
    .filter((transaction) => transaction.type === "expense")
    .reduce((sum, transaction) => sum + transaction.amount, 0);

  return (
    <div className="flex flex-col">
      {/* Header */}
      <div
        ref={headerRef}
        className="sticky top-0 z-40 -mx-4 -mt-4 mb-8 border-b border-border/60 bg-bg px-4 py-2"
      >
        <HeaderSection
          name={profile.name}
          avatar={profile.avatar}
          unreadSummaryCount={unreadSummaryCount}
        />
      </div>

      {/* Balance Card */}
      <div ref={cardRef}>
        <BalanceCardSection
          balance={balance}
          income={income}
          expense={expense}
        />
      </div>

      {/* Recent Transactions */}
      <RecentTransactionsSection transactions={recentTransactions} limit={10} />

      <Link
        to="/add"
        aria-label="Tambah transaksi"
        title="Tambah transaksi"
        data-tour="add-btn"
        className="fixed bottom-[calc(5.5rem+env(safe-area-inset-bottom))] right-4 z-40 inline-flex h-14 w-14 items-center justify-center rounded-full bg-primary text-white shadow-lg transition hover:bg-primary-hover active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2"
      >
        <Plus className="h-6 w-6" />
      </Link>

      {/* Quick Tour */}
      <HomeQuickTour
        steps={steps}
        open={runTour && steps.length > 0}
        onFinish={onFinishTour}
      />
    </div>
  );
}

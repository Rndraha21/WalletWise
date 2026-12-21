import { useEffect, useState } from "react";
import { useNavigate, useSearchParams } from "react-router-dom";

import {
  getWalletsWithSummary,
  insertTransaction,
  type Transaction,
  type TransactionItem,
  type Wallet,
} from "../db";

import { invalidateDataCache } from "../utils/dataCache";

import type {
  CustomCategoryItem,
  ReceiptLineItem,
  TransactionKind,
} from "../utils/transactionFormType";

import { TransactionTypeSelector } from "../section/addTransaction/TransactionTypeSelector";
import { TransactionAmount } from "../section/addTransaction/TransactionAmount";
import { CategoryPickerGrid } from "../section/addTransaction/CategoryPickerGrid";
import { ReceiptItemsSection } from "../section/addTransaction/ReceiptItemsSection";
import { WalletSelector } from "../section/addTransaction/WalletSelector";
import { TransactionDetails } from "../section/addTransaction/TransactionDetails";
import type { ScanResult } from "../utils/receiptScan";
import { ScanReceipt } from "../section/addTransaction/ScanReceipt";
import { TransferWalletSection } from "../section/addTransaction/TransferWalletSelection";
import { useUnsavedBackGuard } from "../hooks/useUnvsavedBackGuardParams";
import { CancelTransactionModal } from "../components/CancelTransactionModal";
import { PageBackHeader } from "../components/PageBackHeader";
import {
  getCustomCategories,
  saveCustomCategories,
} from "../utils/customCategories";
import {
  createCategoryId,
  DEFAULT_CATEGORY_IDS,
  getTransactionCategoryId,
  SYSTEM_CATEGORY_IDS,
} from "../utils/transactionCategories";

// Path halaman detail struk. SESUAIKAN dengan route yang lo pakai di router.
const receiptPath = (id: string) => `/receipt/${id}`;

function formatLocalDateInput(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${year}-${month}-${day}`;
}

function formatLocalTimeInput(date: Date): string {
  return `${String(date.getHours()).padStart(2, "0")}:${String(
    date.getMinutes(),
  ).padStart(2, "0")}`;
}

export function AddTransactionPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const scopedWalletId = searchParams.get("walletId") ?? "";

  // Transaction
  const [kind, setKind] = useState<TransactionKind>("income");
  const [amount, setAmount] = useState(0);
  const [selectedCategory, setSelectedCategory] = useState<{
    id: string | null;
    name: string;
    kind: "expense" | "income";
  }>({
    id: DEFAULT_CATEGORY_IDS.income.salary,
    name: "Gaji",
    kind: "income",
  });

  const [showCancelModal, setShowCancelModal] = useState(false);

  // Tanggal & jam lokal perangkat
  const [dateInput, setDateInput] = useState(() =>
    formatLocalDateInput(new Date()),
  );
  const [timeInput, setTimeInput] = useState(() =>
    formatLocalTimeInput(new Date()),
  );

  const [note, setNote] = useState("");
  const [items, setItems] = useState<ReceiptLineItem[]>([]);
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Wallet (Pengeluaran & Pemasukan)
  const [wallets, setWallets] = useState<
    (Wallet & { currentBalance: number })[]
  >([]);
  const [selectedWalletId, setSelectedWalletId] = useState(scopedWalletId);

  // Transfer antar dompet sendiri
  const [sourceWalletId, setSourceWalletId] = useState(scopedWalletId);
  const [targetWalletId, setTargetWalletId] = useState("");
  const [adminFee, setAdminFee] = useState<number>(0);

  // Custom Categories
  const [customCategories, setCustomCategories] = useState<
    CustomCategoryItem[]
  >(() => {
    try {
      return getCustomCategories();
    } catch (error) {
      console.error("Gagal memuat kategori kustom:", error);
      return [];
    }
  });

  // Load wallets
  useEffect(() => {
    let isMounted = true;

    const loadWallets = async () => {
      try {
        const walletData = await getWalletsWithSummary();
        if (!isMounted) return;

        const mappedWallets = walletData.map((wallet) => ({
          ...wallet,
          currentBalance: wallet.balance,
        }));

        setWallets(mappedWallets);
        const preferredWalletId = mappedWallets.some(
          (wallet) => wallet.id === scopedWalletId,
        )
          ? scopedWalletId
          : (mappedWallets[0]?.id ?? "");
        setSelectedWalletId(preferredWalletId);
        setSourceWalletId(preferredWalletId);

        setTargetWalletId((currentDst) => {
          if (
            currentDst &&
            currentDst !== preferredWalletId &&
            mappedWallets.some((wallet) => wallet.id === currentDst)
          ) {
            return currentDst;
          }
          const secondWallet = mappedWallets.find(
            (wallet) => wallet.id !== preferredWalletId,
          );
          return secondWallet?.id || preferredWalletId;
        });
      } catch (error) {
        console.error("Gagal mengambil data dompet:", error);
      }
    };

    loadWallets();

    return () => {
      isMounted = false;
    };
  }, [scopedWalletId]);

  // Change transaction type
  function handleKindChange(nextKind: TransactionKind) {
    setKind(nextKind);
    setFormError("");

    if (nextKind === "income") {
      setSelectedCategory({
        id: DEFAULT_CATEGORY_IDS.income.salary,
        name: "Gaji",
        kind: "income",
      });
    } else if (nextKind === "expense") {
      setSelectedCategory({
        id: DEFAULT_CATEGORY_IDS.expense.food,
        name: "Makanan",
        kind: "expense",
      });
    } else if (nextKind === "transfer" && wallets.length >= 2) {
      if (!sourceWalletId) setSourceWalletId(wallets[0].id);
      if (!targetWalletId || targetWalletId === sourceWalletId) {
        const fallbackTarget = wallets.find(
          (w) => w.id !== (sourceWalletId || wallets[0].id),
        );
        if (fallbackTarget) setTargetWalletId(fallbackTarget.id);
      }
    }
  }

  function handleSwapTransferWallets() {
    setFormError("");
    setSourceWalletId(targetWalletId);
    setTargetWalletId(sourceWalletId);
  }

  // Add custom category
  async function handleAddCustomCategory(
    name: string,
  ): Promise<CustomCategoryItem | null> {
    const targetKind = kind === "income" ? "income" : "expense";

    const exists = customCategories.find(
      (category) =>
        category.kind === targetKind &&
        category.name.toLowerCase() === name.toLowerCase(),
    );

    if (exists) return exists;

    const newCategory: CustomCategoryItem = {
      id: createCategoryId(),
      name,
      kind: targetKind,
    };
    const updated = [...customCategories, newCategory];

    try {
      await saveCustomCategories(updated);
      setCustomCategories(updated);
      return newCategory;
    } catch (error) {
      console.error("Gagal menyimpan kategori kustom:", error);
      setFormError("Gagal menyimpan kategori kustom. Coba lagi.");
      return null;
    }
  }

  // Scan receipt
  function handleScanResult(r: ScanResult) {
    const newId = () =>
      crypto.randomUUID
        ? crypto.randomUUID()
        : String(Date.now() + Math.random());

    if (r.documentType === "transfer") {
      const isIncome = kind === "income";
      const fee = r.adminFee ?? 0;
      const nominal =
        r.transferAmount && r.transferAmount > 0
          ? r.transferAmount
          : Math.max(0, (r.total ?? 0) - fee);

      // pemasukan: lawan transaksinya pengirim. pengeluaran: penerima.
      const party = isIncome ? r.senderName : (r.recipientName ?? r.merchant);
      const label = isIncome ? "Transfer dari" : "Transfer ke";

      const mapped: ReceiptLineItem[] = [];
      if (nominal > 0) {
        mapped.push({
          id: newId(),
          name: `${label} ${party || "-"}`,
          qty: 1,
          unitPrice: nominal,
        });
      }
      // biaya admin hanya dicatat sebagai pengeluaran, tidak pernah di pemasukan
      if (!isIncome && fee > 0) {
        mapped.push({
          id: newId(),
          name: "Biaya Admin",
          qty: 1,
          unitPrice: fee,
        });
      }

      setItems(mapped);
      setAmount(isIncome ? nominal : nominal + fee);

      if (party && !note.trim()) setNote(party);
    } else {
      const mapped: ReceiptLineItem[] = r.items.map((i) => ({
        id: newId(),
        name: i.name,
        qty: Math.max(1, Math.round(i.qty) || 1),
        unitPrice: Math.max(0, Math.round(i.price) || 0),
      }));

      if (mapped.length > 0) {
        setItems(mapped);
        const sum = mapped.reduce((s, i) => s + i.qty * i.unitPrice, 0);
        setAmount(r.total && r.total > 0 ? r.total : sum);
      } else if (r.total) {
        setAmount(r.total);
      }

      if (r.merchant && !note.trim()) setNote(r.merchant);

      // kategori hanya untuk struk belanja di tab Pengeluaran
      if (kind === "expense" && r.category) {
        setSelectedCategory({
          id: getTransactionCategoryId(r.category, "expense", customCategories),
          name: r.category,
          kind: "expense",
        });
      }
    }

    if (r.date) setDateInput(r.date);
    if (r.time) setTimeInput(r.time);
  }

  const hasUnsavedChanges =
    amount > 0 ||
    items.length > 0 ||
    note.trim().length > 0 ||
    (kind === "transfer" && adminFee > 0);

  function executeLeavePage() {
    setShowCancelModal(false);
    navigate(scopedWalletId ? "/wallets" : "/", { replace: true });
  }

  function handleBackRequest() {
    if (submitting) return;
    if (hasUnsavedChanges) {
      setShowCancelModal(true);
      return;
    }
    executeLeavePage();
  }

  useUnsavedBackGuard({
    when: hasUnsavedChanges && !submitting,
    onAttemptLeave: () => setShowCancelModal(true),
  });

  // Submit transaction
  async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setFormError("");

    if (amount <= 0 || submitting) return;
    if (
      scopedWalletId &&
      !wallets.some((wallet) => wallet.id === scopedWalletId)
    ) {
      setFormError("Dompet yang dipilih tidak ditemukan.");
      return;
    }
    if (!dateInput || !timeInput) return;
    if (
      kind !== "transfer" &&
      (!selectedCategory.id ||
        selectedCategory.kind !== (kind === "income" ? "income" : "expense"))
    ) {
      setFormError("Pilih kategori yang tersedia sebelum menyimpan.");
      return;
    }

    const transactionDate = new Date(`${dateInput}T${timeInput}:00`);
    if (Number.isNaN(transactionDate.getTime())) {
      setFormError("Tanggal atau jam transaksi tidak valid.");
      return;
    }

    setSubmitting(true);

    try {
      const isoDate = transactionDate.toISOString();
      const noteText = note.trim();

      // Mode Transfer antar dompet milik user
      if (kind === "transfer") {
        if (!sourceWalletId || !targetWalletId) {
          setFormError("Pilih dompet sumber dan tujuan transfer.");
          return;
        }

        if (sourceWalletId === targetWalletId) {
          setFormError("Dompet sumber dan tujuan harus berbeda.");
          return;
        }

        const sourceWallet = wallets.find((w) => w.id === sourceWalletId);
        const targetWallet = wallets.find((w) => w.id === targetWalletId);

        if (!sourceWallet || !targetWallet) {
          setFormError("Data dompet tidak ditemukan.");
          return;
        }

        const cleanFee = Math.max(0, Math.round(adminFee) || 0);
        const totalDebitedFromSource = amount + cleanFee;

        if (totalDebitedFromSource > sourceWallet.currentBalance) {
          setFormError(
            `Saldo ${sourceWallet.name} tidak cukup (saldo: Rp${sourceWallet.currentBalance.toLocaleString("id-ID")}, dibutuhkan: Rp${totalDebitedFromSource.toLocaleString("id-ID")}).`,
          );
          return;
        }

        const baseId = crypto.randomUUID
          ? crypto.randomUUID()
          : `trf-${Date.now()}`;

        // 1. Keluar dari dompet sumber (hanya nominal pokok transfer; bukan arus kas bulanan)
        const outgoingTx: Transaction = {
          id: `${baseId}-out`,
          walletId: sourceWallet.id,
          title: `Transfer ke ${targetWallet.name}`,
          amount,
          type: "expense",
          category: "Transfer",
          categoryId: SYSTEM_CATEGORY_IDS.transfer,
          paymentMethod: sourceWallet.name,
          note: `[Transfer]${noteText ? ` ${noteText}` : ""}`,
          createdAt: isoDate,
          items: [],
        };

        // 2. Masuk ke dompet tujuan (nominal pokok transfer; bukan arus kas bulanan)
        const incomingTx: Transaction = {
          id: `${baseId}-in`,
          walletId: targetWallet.id,
          title: `Transfer dari ${sourceWallet.name}`,
          amount,
          type: "income",
          category: "Transfer",
          categoryId: SYSTEM_CATEGORY_IDS.transfer,
          paymentMethod: targetWallet.name,
          note: `[Transfer]${noteText ? ` ${noteText}` : ""}`,
          createdAt: isoDate,
          items: [],
        };

        await insertTransaction(outgoingTx);
        await insertTransaction(incomingTx);

        // 3. Jika ada biaya admin, catat sebagai pengeluaran terpisah agar masuk arus kas
        if (cleanFee > 0) {
          const adminTx: Transaction = {
            id: `${baseId}-fee`,
            walletId: sourceWallet.id,
            title: `Biaya admin transfer ke ${targetWallet.name}`,
            amount: cleanFee,
            type: "expense",
            category: "Biaya Admin",
            categoryId: SYSTEM_CATEGORY_IDS.transferFee,
            paymentMethod: sourceWallet.name,
            note: noteText,
            createdAt: isoDate,
            items: [],
          };

          await insertTransaction(adminTx);
        }

        invalidateDataCache();
        // transfer menghasilkan 2 sampai 3 transaksi, jadi tetap ke daftar
        navigate(scopedWalletId ? "/wallets" : "/transactions", {
          replace: true,
        });
        return;
      }

      // Mode Pengeluaran / Pemasukan normal
      if (wallets.length > 0 && !selectedWalletId) return;

      const chosenWallet = wallets.find(
        (wallet) => wallet.id === selectedWalletId,
      );

      const transactionId = crypto.randomUUID
        ? crypto.randomUUID()
        : `tx-${Date.now()}`;

      const cleanItems: TransactionItem[] = items
        .filter(
          (item) =>
            item.name.trim().length > 0 && item.qty > 0 && item.unitPrice > 0,
        )
        .map((item, index) => ({
          id: crypto.randomUUID
            ? crypto.randomUUID()
            : `item-${Date.now()}-${index}`,
          transactionId,
          name: item.name.trim(),
          qty: item.qty,
          price: item.unitPrice,
          subtotal: item.qty * item.unitPrice,
        }));

      const titleFallback =
        cleanItems.length > 0
          ? cleanItems.map((item) => item.name).join(", ")
          : noteText || selectedCategory.name;

      const payload: Transaction = {
        id: transactionId,
        walletId: chosenWallet?.id ?? "",
        title: titleFallback,
        amount,
        type: kind === "income" ? "income" : "expense",
        category: selectedCategory.name,
        categoryId: selectedCategory.id,
        paymentMethod: chosenWallet?.name || "Tunai",
        note: noteText,
        createdAt: isoDate,
        items: cleanItems,
      };

      if (
        kind === "expense" &&
        chosenWallet &&
        amount > chosenWallet.currentBalance
      ) {
        setFormError(
          `Saldo ${chosenWallet.name} tidak cukup (saldo: Rp${chosenWallet.currentBalance.toLocaleString("id-ID")}, pengeluaran: Rp${amount.toLocaleString("id-ID")}).`,
        );
        return;
      }

      await insertTransaction(payload);

      invalidateDataCache();

      // insertTransaction menghitung ulang amount dari subtotal item,
      // jadi data yang dikirim ke halaman detail harus memakai nilai yang sama
      const savedTransaction: Transaction = {
        ...payload,
        amount:
          cleanItems.length > 0
            ? cleanItems.reduce((sum, entry) => sum + entry.subtotal, 0)
            : payload.amount,
      };

      // 1) ganti halaman Tambah dengan daftar, supaya tombol back dari detail
      //    mendarat di daftar dan bukan di form
      navigate(scopedWalletId ? "/wallets" : "/transactions", {
        replace: true,
      });
      // 2) buka halaman detail struk di atasnya
      navigate(receiptPath(savedTransaction.id), {
        state: { transaction: savedTransaction, justCreated: true },
      });
    } catch (err) {
      console.error("Gagal menyimpan transaksi:", err);
      setFormError("Gagal menyimpan transaksi. Coba lagi.");
    } finally {
      setSubmitting(false);
    }
  }

  const isTransfer = kind === "transfer";

  const kindLabel =
    kind === "transfer"
      ? "transfer"
      : kind === "income"
        ? "pemasukan"
        : "pengeluaran";

  const cleanFee = Math.max(0, Math.round(adminFee) || 0);
  const activeSourceWallet = wallets.find((w) => w.id === sourceWalletId);
  const activeExpenseWallet = wallets.find((w) => w.id === selectedWalletId);

  const isInsufficientBalance =
    kind === "transfer"
      ? Boolean(
          activeSourceWallet &&
          amount + cleanFee > activeSourceWallet.currentBalance,
        )
      : kind === "expense"
        ? Boolean(
            activeExpenseWallet && amount > activeExpenseWallet.currentBalance,
          )
        : false;

  return (
    <div className="h-auto bg-bg space-y-4">
      <PageBackHeader title="Catat Transaksi" onBack={handleBackRequest} />

      <form onSubmit={handleSubmit} className="space-y-4 pb-28" noValidate>
        {/* Transaction Type */}
        <TransactionTypeSelector kind={kind} onChange={handleKindChange} />

        {/* Amount */}
        <TransactionAmount
          amount={amount}
          onChange={setAmount}
          adminFee={adminFee}
          isTransfer={isTransfer}
        />

        {isInsufficientBalance && (
          <p className="text-xs text-center font-medium text-danger px-1">
            Saldo dompet sumber tidak mencukupi untuk transaksi ini.
          </p>
        )}

        {/* Receipt Items: hanya untuk pengeluaran/pemasukan */}
        {!isTransfer && (
          <ReceiptItemsSection
            items={items}
            onChangeItems={setItems}
            onApplyTotalToAmount={setAmount}
          />
        )}

        {/* Category: hanya untuk pengeluaran/pemasukan */}
        {!isTransfer && (
          <CategoryPickerGrid
            kind={kind}
            selectedCategoryId={selectedCategory.id}
            onSelectCategory={(category) => setSelectedCategory(category)}
            customCategories={customCategories}
            onAddCustomCategory={handleAddCustomCategory}
          />
        )}

        {/* Wallet / Transfer */}
        {isTransfer ? (
          <TransferWalletSection
            wallets={wallets}
            sourceWalletId={sourceWalletId}
            targetWalletId={targetWalletId}
            adminFee={adminFee}
            onChangeSourceWallet={(id) => {
              setFormError("");
              setSourceWalletId(id);
            }}
            onChangeTargetWallet={(id) => {
              setFormError("");
              setTargetWalletId(id);
            }}
            onSwapWallets={handleSwapTransferWallets}
            onChangeAdminFee={setAdminFee}
            lockSourceWallet={Boolean(scopedWalletId)}
          />
        ) : (
          <section className="rounded-2xl bg-surface p-4 shadow-sm border border-border/60 space-y-4">
            <WalletSelector
              wallets={wallets}
              selectedWalletId={selectedWalletId}
              onSelectWallet={setSelectedWalletId}
              locked={Boolean(scopedWalletId)}
            />

            <TransactionDetails
              date={dateInput}
              onChangeDate={setDateInput}
              time={timeInput}
              onChangeTime={setTimeInput}
              note={note}
              onChangeNote={setNote}
            />
          </section>
        )}

        {/* Tanggal, Jam, Catatan saat mode transfer */}
        {isTransfer && (
          <section className="rounded-2xl bg-surface p-4 shadow-sm border border-border/60 space-y-4">
            <TransactionDetails
              date={dateInput}
              onChangeDate={setDateInput}
              time={timeInput}
              onChangeTime={setTimeInput}
              note={note}
              onChangeNote={setNote}
            />
          </section>
        )}

        {/* Scan Struk: sembunyikan saat mode transfer */}
        {!isTransfer && (
          <section className="rounded-2xl bg-surface p-4 shadow-sm border border-border/60 space-y-4">
            <ScanReceipt onResult={handleScanResult} />
          </section>
        )}

        {formError && (
          <p className="text-xs font-medium text-danger px-1">{formError}</p>
        )}

        {/* Submit */}
        <div className="fixed inset-x-0 bottom-0 z-30 border-t border-border bg-bg px-4 pt-3 pb-[calc(env(safe-area-inset-bottom)+0.75rem)]">
          <button
            type="submit"
            disabled={
              submitting ||
              amount <= 0 ||
              isInsufficientBalance ||
              Boolean(
                scopedWalletId &&
                !wallets.some((wallet) => wallet.id === scopedWalletId),
              )
            }
            className="mx-auto block w-full max-w-md rounded-2xl bg-primary py-3.5 text-sm font-semibold text-white shadow-sm transition-colors hover:bg-primary-hover disabled:opacity-50"
          >
            {submitting
              ? "Menyimpan..."
              : isTransfer
                ? "Simpan Transfer"
                : "Simpan Transaksi"}
          </button>
        </div>
      </form>
      <CancelTransactionModal
        open={showCancelModal}
        kindLabel={kindLabel}
        onStay={() => setShowCancelModal(false)}
        onConfirmLeave={executeLeavePage}
      />
    </div>
  );
}

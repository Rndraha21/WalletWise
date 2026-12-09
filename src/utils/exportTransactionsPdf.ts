import jsPDF, { GState } from "jspdf";
import autoTable from "jspdf-autotable";
import type { Transaction, Wallet } from "../db";
import { formatMonthLabel, formatRupiah } from "./transactionFormat";
import logoUrl from "../assets/walletwise-logo.png";

interface ExportPdfOptions {
  transactions: Transaction[];
  selectedMonth: string;
  periodLabel?: string;
  typeLabel?: string;
  categoryLabel?: string;
  userName?: string;
  openingBalance?: number;
  wallet?: Pick<
    Wallet,
    "id" | "name" | "type" | "accountName" | "accountNumber"
  >;
}

type RGB = [number, number, number];

const BRAND: RGB = [16, 124, 96];
const HEAD_BG: RGB = [168, 213, 226];
const TEXT: RGB = [30, 30, 30];
const MUTED: RGB = [120, 120, 120];
const LINE: RGB = [205, 205, 205];

const M = 12;
const RIGHT = 210 - M;

const COLS = [
  { id: "Tanggal Transaksi", en: "Transaction Date" },
  { id: "Uraian Transaksi", en: "Transaction Description" },
  { id: "Kategori", en: "Category" },
  { id: "Debet", en: "Debit" },
  { id: "Kredit", en: "Credit" },
  { id: "Saldo", en: "Balance" },
];

const pad = (n: number) => String(n).padStart(2, "0");

function fmtDateShort(d: Date) {
  return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${String(d.getFullYear()).slice(-2)}`;
}

function fmtDateTime(dateStr: string) {
  const d = new Date(dateStr);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${fmtDateShort(d)} ${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

// ---------- Terbilang (angka -> huruf, Bahasa Indonesia dan Inggris) ----------
const SATUAN = [
  "",
  "satu",
  "dua",
  "tiga",
  "empat",
  "lima",
  "enam",
  "tujuh",
  "delapan",
  "sembilan",
  "sepuluh",
  "sebelas",
];

function toWords(n: number): string {
  if (n < 12) return SATUAN[n];
  if (n < 20) return `${toWords(n - 10)} belas`;
  if (n < 100) {
    const rest = n % 10;
    return `${toWords(Math.floor(n / 10))} puluh${rest ? " " + toWords(rest) : ""}`;
  }
  if (n < 200) return `seratus${n > 100 ? " " + toWords(n - 100) : ""}`;
  if (n < 1000) {
    const rest = n % 100;
    return `${toWords(Math.floor(n / 100))} ratus${rest ? " " + toWords(rest) : ""}`;
  }
  if (n < 2000) return `seribu${n > 1000 ? " " + toWords(n - 1000) : ""}`;
  if (n < 1_000_000) {
    const rest = n % 1000;
    return `${toWords(Math.floor(n / 1000))} ribu${rest ? " " + toWords(rest) : ""}`;
  }
  if (n < 1_000_000_000) {
    const rest = n % 1_000_000;
    return `${toWords(Math.floor(n / 1_000_000))} juta${rest ? " " + toWords(rest) : ""}`;
  }
  if (n < 1_000_000_000_000) {
    const rest = n % 1_000_000_000;
    return `${toWords(Math.floor(n / 1_000_000_000))} miliar${rest ? " " + toWords(rest) : ""}`;
  }
  const rest = n % 1_000_000_000_000;
  return `${toWords(Math.floor(n / 1_000_000_000_000))} triliun${rest ? " " + toWords(rest) : ""}`;
}

function terbilang(amount: number): string {
  const value = Math.round(Math.abs(amount));
  const words = value === 0 ? "nol" : toWords(value);
  const titled = words
    .split(" ")
    .map((w) => w.charAt(0).toUpperCase() + w.slice(1))
    .join(" ");
  return `${amount < 0 ? "Minus " : ""}${titled} Rupiah`;
}

const ENGLISH_ONES = [
  "Zero",
  "One",
  "Two",
  "Three",
  "Four",
  "Five",
  "Six",
  "Seven",
  "Eight",
  "Nine",
  "Ten",
  "Eleven",
  "Twelve",
  "Thirteen",
  "Fourteen",
  "Fifteen",
  "Sixteen",
  "Seventeen",
  "Eighteen",
  "Nineteen",
];

const ENGLISH_TENS = [
  "",
  "",
  "Twenty",
  "Thirty",
  "Forty",
  "Fifty",
  "Sixty",
  "Seventy",
  "Eighty",
  "Ninety",
];

function toEnglishWords(n: number): string {
  if (n < 20) return ENGLISH_ONES[n];
  if (n < 100) {
    const rest = n % 10;
    return `${ENGLISH_TENS[Math.floor(n / 10)]}${rest ? `-${toEnglishWords(rest)}` : ""}`;
  }
  if (n < 1000) {
    const rest = n % 100;
    return `${toEnglishWords(Math.floor(n / 100))} Hundred${rest ? ` ${toEnglishWords(rest)}` : ""}`;
  }
  if (n < 1_000_000) {
    const rest = n % 1000;
    return `${toEnglishWords(Math.floor(n / 1000))} Thousand${rest ? ` ${toEnglishWords(rest)}` : ""}`;
  }
  if (n < 1_000_000_000) {
    const rest = n % 1_000_000;
    return `${toEnglishWords(Math.floor(n / 1_000_000))} Million${rest ? ` ${toEnglishWords(rest)}` : ""}`;
  }
  if (n < 1_000_000_000_000) {
    const rest = n % 1_000_000_000;
    return `${toEnglishWords(Math.floor(n / 1_000_000_000))} Billion${rest ? ` ${toEnglishWords(rest)}` : ""}`;
  }
  const rest = n % 1_000_000_000_000;
  return `${toEnglishWords(Math.floor(n / 1_000_000_000_000))} Trillion${rest ? ` ${toEnglishWords(rest)}` : ""}`;
}

function terbilangEnglish(amount: number): string {
  const value = Math.round(Math.abs(amount));
  const words = value === 0 ? "Zero" : toEnglishWords(value);
  return `${amount < 0 ? "Negative " : ""}${words} Rupiah`;
}

function loadImageAsDataUrl(src: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth || img.width;
      canvas.height = img.naturalHeight || img.height;
      const ctx = canvas.getContext("2d");
      if (!ctx) {
        reject(new Error("Canvas context tidak tersedia"));
        return;
      }
      ctx.drawImage(img, 0, 0);
      resolve(canvas.toDataURL("image/png"));
    };
    img.onerror = () => reject(new Error(`Gagal memuat gambar: ${src}`));
    img.src = src;
  });
}

type Align = "left" | "center" | "right";

function bilingual(
  doc: jsPDF,
  id: string,
  en: string,
  x: number,
  y: number,
  align: Align = "left",
  bold = false,
  idSize = 9,
  enSize = 9,
) {
  doc.setFont("helvetica", bold ? "bold" : "normal");
  doc.setFontSize(idSize);
  doc.setTextColor(...TEXT);
  doc.text(id, x, y, { align });
  doc.setFont("helvetica", "italic");
  doc.setFontSize(enSize);
  doc.setTextColor(...MUTED);
  doc.text(en, x, y + 3.8, { align });
}

function field(
  doc: jsPDF,
  x: number,
  y: number,
  id: string,
  en: string,
  value: string,
  valueX: number,
  boldValue = false,
) {
  bilingual(doc, id, en, x, y);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT);
  doc.text(":", valueX - 4, y);
  doc.setFont("helvetica", boldValue ? "bold" : "normal");
  doc.text(value, valueX, y);
}

function drawPageHeader(
  doc: jsPDF,
  page: number,
  total: number,
  logoDataUrl?: string,
) {
  let textStartX = M;

  if (logoDataUrl) {
    doc.addImage(logoDataUrl, "PNG", M, 11, 12, 12);
    textStartX = M + 15;
  }

  doc.setFont("helvetica", "bold");
  doc.setFontSize(20);
  doc.setTextColor(...BRAND);
  doc.text("Wallet Wise", textStartX, 19);

  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(...BRAND);
  doc.text("track smart, spend wise", textStartX, 25);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...TEXT);
  doc.text("LAPORAN TRANSAKSI FINANSIAL", RIGHT, 15, { align: "right" });
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text("STATEMENT OF FINANCIAL TRANSACTION", RIGHT, 20, { align: "right" });

  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT);
  doc.text(`Halaman ${page} dari ${total}`, RIGHT, 29, { align: "right" });
  doc.setTextColor(...MUTED);
  doc.text(`Page ${page} of ${total}`, RIGHT, 33, { align: "right" });

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.4);
  doc.line(M, 38, RIGHT, 38);
}

function drawFooter(doc: jsPDF) {
  doc.setFont("helvetica", "italic");
  doc.setFontSize(9);
  doc.setTextColor(...MUTED);
  doc.text(
    "Dokumen ini dibuat otomatis oleh Wallet Wise dan sah tanpa tanda tangan.",
    105,
    291,
    { align: "center" },
  );
}

function drawWatermark(doc: jsPDF) {
  const pageW = 210;
  const pageH = 297;
  const stepX = 15; // jarak horizontal antar watermark
  const stepY = 12; // jarak vertikal antar baris

  doc.saveGraphicsState();
  doc.setGState(new GState({ opacity: 0.09 }));
  doc.setFont("helvetica", "bold");
  doc.setFontSize(12);
  doc.setTextColor(...BRAND);

  let row = 0;
  for (let y = 0; y < pageH + stepY; y += stepY) {
    // geser tiap baris ganjil setengah langkah supaya berselang-seling
    const offset = row % 2 === 0 ? 0 : stepX / 2;
    for (let x = -stepX + offset; x < pageW + stepX; x += stepX) {
      doc.text("Wallet Wise", x, y, { angle: 30 });
    }
    row++;
  }

  doc.restoreGraphicsState();
}

/* eslint-disable @typescript-eslint/no-explicit-any */
function saveAndOpenPdf(doc: jsPDF, fileName: string): Promise<void> {
  const w = window as any;

  // browser biasa (npm run dev): pakai download normal
  if (!w.cordova || !w.resolveLocalFileSystemURL) {
    doc.save(fileName);
    return Promise.resolve();
  }

  const blob = doc.output("blob");

  return new Promise((resolve, reject) => {
    w.resolveLocalFileSystemURL(
      w.cordova.file.cacheDirectory,
      (dir: any) => {
        dir.getFile(
          fileName,
          { create: true },
          (fileEntry: any) => {
            fileEntry.createWriter((writer: any) => {
              writer.onwriteend = () => {
                w.cordova.plugins.fileOpener2.open(
                  fileEntry.nativeURL,
                  "application/pdf",
                  {
                    success: () => resolve(),
                    error: (e: unknown) => reject(e),
                  },
                );
              };
              writer.onerror = (e: unknown) => reject(e);
              writer.write(blob);
            }, reject);
          },
          reject,
        );
      },
      reject,
    );
  });
}

export async function exportTransactionsToPdf({
  transactions,
  selectedMonth,
  periodLabel,
  typeLabel = "Semua",
  categoryLabel = "Semua Kategori",
  userName = "Pengguna",
  openingBalance = 0,
  wallet,
}: ExportPdfOptions) {
  const doc = new jsPDF({ orientation: "portrait", unit: "mm", format: "a4" });

  let logoDataUrl: string | undefined;
  try {
    logoDataUrl = await loadImageAsDataUrl(logoUrl);
  } catch {
    logoDataUrl = undefined;
  }

  const periodText =
    periodLabel ??
    (selectedMonth === "all" ? "Semua Bulan" : formatMonthLabel(selectedMonth));

  const sorted = [...transactions].sort(
    (a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime(),
  );

  const totalDebit = sorted
    .filter((t) => t.type === "expense")
    .reduce((s, t) => s + t.amount, 0);
  const totalCredit = sorted
    .filter((t) => t.type === "income")
    .reduce((s, t) => s + t.amount, 0);
  const closingBalance = openingBalance + totalCredit - totalDebit;

  // ---------- Blok info halaman 1 ----------
  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.4);
  doc.rect(M, 43, 88, 32);
  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT);
  doc.text("Kepada Yth. /", M + 3, 50);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...MUTED);
  doc.text("To :", M + 3 + doc.getTextWidth("Kepada Yth. / "), 50);
  doc.setFont("helvetica", "bold");
  doc.setFontSize(11);
  doc.setTextColor(...TEXT);
  const accountName = wallet?.accountName?.trim().toUpperCase();
  const recipientName = accountName || userName;
  const walletName = wallet?.name?.trim();
  doc.text(recipientName.toUpperCase(), M + 3, 62, { maxWidth: 82 });

  if (wallet) {
    let detailY = 68;
    if (accountName) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...TEXT);
      doc.text(walletName!, M + 3, detailY, {
        maxWidth: 82,
      });
      detailY += 4;
    }

    const accountNumber = wallet.accountNumber?.trim();
    const accountNumberLabel =
      wallet.type === "bank"
        ? "No. Rekening"
        : wallet.type === "ewallet"
          ? "No. HP"
          : null;
    if (accountNumber && accountNumberLabel) {
      doc.setFont("helvetica", "normal");
      doc.setFontSize(9);
      doc.setTextColor(...TEXT);
      doc.text(`${accountNumberLabel}: ${accountNumber}`, M + 3, detailY, {
        maxWidth: 82,
      });
    }
  }

  field(
    doc,
    112,
    49,
    "Tanggal Laporan",
    "Statement Date",
    fmtDateShort(new Date()),
    148,
  );
  field(
    doc,
    112,
    61,
    "Periode Transaksi",
    "Transaction Period",
    periodText,
    148,
  );

  const gy = 84;
  field(doc, M, gy, "Jenis Transaksi", "Transaction Type", typeLabel, 50);
  field(doc, M, gy + 11, "Kategori", "Category", categoryLabel, 50);
  field(doc, M, gy + 22, "Mata Uang", "Currency", "IDR", 50);

  field(
    doc,
    112,
    gy,
    "Jumlah Transaksi",
    "Total Transactions",
    String(sorted.length),
    148,
  );
  field(
    doc,
    112,
    gy + 11,
    "Total Debet",
    "Total Debit",
    formatRupiah(totalDebit),
    148,
  );
  field(
    doc,
    112,
    gy + 22,
    "Total Kredit",
    "Total Credit",
    formatRupiah(totalCredit),
    148,
  );

  // ---------- Tabel mutasi ----------
  let balance = openingBalance;
  const rows = sorted.map((tx) => {
    const isIncome = tx.type === "income";
    balance += isIncome ? tx.amount : -tx.amount;

    const items =
      tx.items && tx.items.length > 0
        ? "\nItem: " +
          tx.items
            .map((i) => `${i.name} (${i.qty}x ${formatRupiah(i.price)})`)
            .join(", ")
        : "";
    const wallet = tx.paymentMethod ? `\nVia ${tx.paymentMethod}` : "";
    const note = tx.note ? `\nCatatan: ${tx.note}` : "";

    return [
      fmtDateTime(tx.createdAt),
      `${tx.title}${wallet}${items}${note}`,
      tx.category,
      formatRupiah(isIncome ? 0 : tx.amount),
      formatRupiah(isIncome ? tx.amount : 0),
      formatRupiah(balance),
    ];
  });

  autoTable(doc, {
    startY: gy + 33,
    margin: { top: 42, left: M, right: M, bottom: 18 },
    theme: "plain",
    head: [COLS.map(() => "")],
    body:
      rows.length > 0
        ? rows
        : [
            [
              "-",
              "Tidak ada transaksi pada periode/filter ini",
              "-",
              "-",
              "-",
              "-",
            ],
          ],
    headStyles: { fillColor: HEAD_BG, minCellHeight: 11 },
    styles: {
      fontSize: 9,
      textColor: TEXT,
      valign: "top",
      cellPadding: { top: 2.5, bottom: 2.5, left: 2, right: 2 },
    },
    columnStyles: {
      0: { cellWidth: 28 },
      1: { cellWidth: 58 },
      2: { cellWidth: 22 },
      3: { cellWidth: 25, halign: "right" },
      4: { cellWidth: 25, halign: "right" },
      5: { cellWidth: 28, halign: "right" },
    },
    didDrawCell: (d) => {
      const { cell, column, section } = d;
      if (section === "head") {
        const c = COLS[column.index];
        bilingual(
          doc,
          c.id,
          c.en,
          cell.x + cell.width / 2,
          cell.y + 4.8,
          "center",
          true,
          9,
          9,
        );
        doc.setDrawColor(255, 255, 255);
        doc.setLineWidth(0.6);
        doc.line(
          cell.x + cell.width,
          cell.y,
          cell.x + cell.width,
          cell.y + cell.height,
        );
      } else if (section === "body") {
        doc.setDrawColor(...LINE);
        doc.setLineWidth(0.2);
        doc.line(
          cell.x,
          cell.y + cell.height,
          cell.x + cell.width,
          cell.y + cell.height,
        );
      }
    },
  });

  // ---------- Ringkasan akhir ----------
  const lastY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? 150;

  autoTable(doc, {
    startY: lastY + 6,
    margin: { top: 42, left: 112, right: M, bottom: 18 },
    theme: "plain",
    styles: { fontSize: 9, textColor: TEXT, cellPadding: 1.5 },
    columnStyles: { 0: { cellWidth: 40 }, 1: { halign: "right" } },
    body: [
      ["Saldo Awal", formatRupiah(openingBalance)],
      ["Total Debet", formatRupiah(totalDebit)],
      ["Total Kredit", formatRupiah(totalCredit)],
      ["Saldo Akhir", formatRupiah(closingBalance)],
    ],
    didParseCell: (d) => {
      if (d.row.index === 3) d.cell.styles.fontStyle = "bold";
    },
  });

  // ---------- Terbilang / In Words ----------
  const afterSummaryY =
    (doc as unknown as { lastAutoTable?: { finalY?: number } }).lastAutoTable
      ?.finalY ?? lastY + 40;

  const wordsText = terbilang(closingBalance);
  const englishWordsText = terbilangEnglish(closingBalance);
  const boxW = RIGHT - M;
  const textW = boxW - 6;

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  const wordLines = doc.splitTextToSize(`${wordsText}`, textW) as string[];
  doc.setFont("helvetica", "italic");
  const englishWordLines = doc.splitTextToSize(
    `${englishWordsText}`,
    textW,
  ) as string[];
  const boxH = 10 + (wordLines.length + englishWordLines.length) * 4.6;

  let boxY = afterSummaryY + 6;
  if (boxY + boxH > 280) {
    doc.addPage();
    boxY = 44;
  }

  doc.setDrawColor(...LINE);
  doc.setLineWidth(0.4);
  doc.rect(M, boxY, boxW, boxH);

  doc.setFont("helvetica", "normal");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT);
  doc.text("Terbilang /", M + 3, boxY + 5.5);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...MUTED);
  doc.text("In Words :", M + 3 + doc.getTextWidth("Terbilang / "), boxY + 5.5);

  doc.setFont("helvetica", "bold");
  doc.setFontSize(9);
  doc.setTextColor(...TEXT);
  doc.text(wordLines, M + 3, boxY + 11);
  doc.setFont("helvetica", "italic");
  doc.setTextColor(...MUTED);
  doc.text(englishWordLines, M + 3, boxY + 11 + wordLines.length * 4.6);

  // ---------- Header, nomor halaman, footer di semua halaman ----------
  const total = doc.getNumberOfPages();
  for (let i = 1; i <= total; i++) {
    doc.setPage(i);
    drawWatermark(doc);
    drawPageHeader(doc, i, total, logoDataUrl);
    drawFooter(doc);
  }

  const safeMonth = periodLabel
    ? periodLabel
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/^-|-$/g, "")
    : selectedMonth === "all"
      ? "semua-bulan"
      : selectedMonth;
  const walletSuffix = wallet ? `-wallet-${wallet.id}` : "";
  await saveAndOpenPdf(
    doc,
    `walletwise-mutasi-${safeMonth}${walletSuffix}.pdf`,
  );
}

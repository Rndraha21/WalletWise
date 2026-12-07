export type TransactionKind = "expense" | "income" | "transfer";

export interface ReceiptLineItem {
  id: string;
  name: string;
  qty: number;
  unitPrice: number;
}

export interface CustomCategoryItem {
  id: string;
  name: string;
  kind: "expense" | "income";
}

export interface WalletOption {
  id: string;
  name: string;
  balance: number;
}

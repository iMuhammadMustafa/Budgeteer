import type { SearchDistinctTransactions, TransactionsView } from "../types/database/Tables.Types";

/** Copy editable details only; view columns and the source row's identity must never become form fields. */
export function pickTransactionDetails(
  transaction: Partial<TransactionsView & SearchDistinctTransactions> & { tags?: string[] | null },
) {
  return {
    name: transaction.name ?? "",
    payee: transaction.payee ?? "",
    description: transaction.description ?? "",
    amount: transaction.amount ?? 0,
    type: transaction.type ?? "Expense",
    accountid: transaction.accountid ?? "",
    categoryid: transaction.categoryid ?? "",
    notes: transaction.notes ?? "",
    tags: transaction.tags ?? null,
    transferaccountid: transaction.transferaccountid ?? null,
  };
}

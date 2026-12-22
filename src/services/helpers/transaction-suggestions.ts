import type { ITransactionRepository } from "@/src/repositories/interfaces/ITransactionRepository";
import type { TransactionsView } from "@/src/types/database/Tables.Types";

/** Read newest-first pages until there are enough distinct names, even when recent rows repeat. */
export async function findRecentDistinctTransactions(
  repo: Pick<ITransactionRepository, "findAllFromView">,
  tenantId: string,
  limit = 6,
): Promise<TransactionsView[]> {
  const recent: TransactionsView[] = [];
  const names = new Set<string>();
  const pageSize = 50;
  for (let offset = 0; recent.length < limit; offset += pageSize) {
    const rows = await repo.findAllFromView(tenantId, { offset, limit: pageSize });
    for (const row of rows) {
      if (row.type === "Transfer" && (row.amount ?? 0) >= 0) continue;
      const name = row.name ?? "";
      if (names.has(name)) continue;
      names.add(name);
      recent.push(row);
      if (recent.length === limit) return recent;
    }
    if (rows.length < pageSize) break;
  }
  return recent;
}

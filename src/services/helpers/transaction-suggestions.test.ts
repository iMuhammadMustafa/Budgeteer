import { describe, expect, it, vi } from "vitest";

import type { TransactionsView } from "@/src/types/database/Tables.Types";

import { findRecentDistinctTransactions } from "./transaction-suggestions";

const row = (id: string, name: string, extra = {}) => ({
  id, name, type: "Expense", amount: -10, ...extra,
}) as TransactionsView;

describe("recent distinct transactions", () => {
  it("keeps the newest row for each name and fills all six slots across pages of duplicates", async () => {
    const rows = [
      ...Array.from({ length: 55 }, (_, i) => row(`coffee-${i}`, "Coffee")),
      ...["Fuel", "Rent", "Lunch", "Groceries", "Utilities", "Older"].map(name => row(name, name)),
    ];
    const findAllFromView = vi.fn(async (_tenant, { offset, limit }) => rows.slice(offset, offset + limit));

    const recent = await findRecentDistinctTransactions({ findAllFromView }, "tenant");

    expect(recent.map(item => item.name)).toEqual(["Coffee", "Fuel", "Rent", "Lunch", "Groceries", "Utilities"]);
    expect(recent[0].id).toBe("coffee-0");
    expect(findAllFromView.mock.calls).toEqual([
      ["tenant", { offset: 0, limit: 50 }],
      ["tenant", { offset: 50, limit: 50 }],
    ]);
  });

  it("skips incoming transfer counterparts before deduplication", async () => {
    const incoming = row("in", "Transfer", { type: "Transfer", amount: 20 });
    const outgoing = row("out", "Transfer", { type: "Transfer", amount: -20 });
    const repo = { findAllFromView: vi.fn().mockResolvedValue([incoming, outgoing, row("coffee", "Coffee")]) };

    expect(await findRecentDistinctTransactions(repo, "tenant")).toEqual([outgoing, row("coffee", "Coffee")]);
  });

  it("stops at the end of history when fewer than six names exist", async () => {
    const repo = { findAllFromView: vi.fn().mockResolvedValue([row("a", "Coffee"), row("b", "Coffee")]) };
    expect(await findRecentDistinctTransactions(repo, "tenant")).toEqual([row("a", "Coffee")]);
    expect(repo.findAllFromView).toHaveBeenCalledTimes(1);
  });

  it("returns an empty list for a new account and propagates query failures", async () => {
    const repo = { findAllFromView: vi.fn().mockResolvedValue([]) };
    expect(await findRecentDistinctTransactions(repo, "tenant")).toEqual([]);
    repo.findAllFromView.mockRejectedValue(new Error("offline"));
    await expect(findRecentDistinctTransactions(repo, "tenant")).rejects.toThrow("offline");
  });
});

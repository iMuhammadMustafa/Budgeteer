import { describe, expect, it } from "vitest";

import { pickTransactionDetails } from "./transaction-suggestions";

describe("copying transaction suggestions", () => {
  it("copies editable details without view columns, ownership, identity, or lifecycle state", () => {
    const recent = {
      id: "old-transaction",
      name: "Transaction",
      payee: "Store",
      description: "Groceries",
      date: "2026-11-18T08:47:45",
      amount: -300,
      type: "Expense" as const,
      accountid: "account",
      categoryid: "category",
      notes: "Weekly shop",
      tags: ["food"],
      isvoid: true,
      isdeleted: true,
      splitfromid: "old-parent",
      transferid: "old-pair",
      transferaccountid: null,
      createdby: "old-user",
      updatedby: "old-user",
      tenantid: "old-tenant",
      createdat: "2026-11-18T14:50:07.231Z",
      updatedat: null,
      categoryname: "Category",
      icon: "Tag",
      groupid: "group",
      groupname: "Group",
      groupicon: "Shapes",
      accountname: "Account",
      currency: "USD",
      balance: 0,
      runningbalance: -200,
      original_amount: -300,
      original_currency: "USD",
      exchange_rate: 1,
      last_used: "2026-11-18T08:47:45",
    };

    expect(pickTransactionDetails(recent)).toEqual({
      name: "Transaction",
      payee: "Store",
      description: "Groceries",
      amount: -300,
      type: "Expense",
      accountid: "account",
      categoryid: "category",
      notes: "Weekly shop",
      tags: ["food"],
      transferaccountid: null,
    });
    expect(recent.id).toBe("old-transaction");
  });

  it("supplies empty values when an autocomplete result omits optional details", () => {
    expect(pickTransactionDetails({ name: "Coffee", amount: null })).toMatchObject({
      name: "Coffee", amount: 0, payee: "", notes: "", tags: null, transferaccountid: null,
    });
  });
});

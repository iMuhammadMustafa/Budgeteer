import { beforeEach, describe, expect, it, vi } from "vitest";

import { TableNames } from "@/src/types/database/TableNames";
import { SupaRepository } from "./BaseSupaRepository";

const mocks = vi.hoisted(() => ({
  from: vi.fn(),
  update: vi.fn(),
  upsert: vi.fn(),
  eqId: vi.fn(),
  eqTenant: vi.fn(),
}));

vi.mock("@/src/providers/Supabase", () => ({
  default: { from: mocks.from },
}));

class TestTransactionRepository extends SupaRepository<any, TableNames.Transactions> {
  protected tableName = TableNames.Transactions;
  protected orderByFieldsDesc = ["date"];
}

describe("SupaRepository.updateMultiple", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mocks.eqTenant.mockResolvedValue({ error: null });
    mocks.eqId.mockReturnValue({ eq: mocks.eqTenant });
    mocks.update.mockReturnValue({ eq: mocks.eqId });
    mocks.from.mockReturnValue({ update: mocks.update, upsert: mocks.upsert });
  });

  it("uses PATCH updates for partial rows instead of insert-shaped upserts", async () => {
    const repo = new TestTransactionRepository();

    await repo.updateMultiple(
      [
        { id: "tx-1", isvoid: true },
        { id: "tx-2", categoryid: "cat-2" },
      ] as any,
      "tenant-1",
    );

    expect(mocks.upsert).not.toHaveBeenCalled();
    expect(mocks.update).toHaveBeenCalledTimes(2);
    expect(mocks.update).toHaveBeenNthCalledWith(
      1,
      expect.objectContaining({ isvoid: true, updatedat: expect.any(String) }),
    );
    expect(mocks.update.mock.calls[0][0]).not.toHaveProperty("id");
    expect(mocks.eqId).toHaveBeenNthCalledWith(1, "id", "tx-1");
    expect(mocks.eqTenant).toHaveBeenNthCalledWith(1, "tenantid", "tenant-1");
  });

  it("rejects rows without an id before issuing an update", async () => {
    const repo = new TestTransactionRepository();

    await expect(repo.updateMultiple([{ isvoid: true }] as any, "tenant-1")).rejects.toThrow(
      "without an id",
    );
    expect(mocks.update).not.toHaveBeenCalled();
  });
});

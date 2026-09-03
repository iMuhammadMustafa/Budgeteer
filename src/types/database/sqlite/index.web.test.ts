import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { initializeSqliteDBAsync, resetSqliteDBConnection, SqliteStorageUnavailableError } from "./index";

const { openDatabaseAsync } = vi.hoisted(() => ({
  openDatabaseAsync: vi.fn(),
}));

vi.mock("expo-sqlite", () => ({ openDatabaseAsync }));
vi.mock("react-native", () => ({ Platform: { OS: "web" } }));

describe("SQLite web storage initialization", () => {
  beforeEach(() => {
    openDatabaseAsync.mockReset();
    resetSqliteDBConnection();
  });

  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it("reports an actionable error before starting Expo's worker when OPFS is denied", async () => {
    const getDirectory = vi.fn().mockRejectedValue(new DOMException("denied", "SecurityError"));
    vi.stubGlobal("navigator", { storage: { getDirectory } });

    await expect(initializeSqliteDBAsync()).rejects.toBeInstanceOf(SqliteStorageUnavailableError);
    expect(getDirectory).toHaveBeenCalledOnce();
    expect(openDatabaseAsync).not.toHaveBeenCalled();
  });

  it("does not retry a non-capacity VFS initialization failure", async () => {
    vi.stubGlobal("navigator", {
      storage: { getDirectory: vi.fn().mockResolvedValue({}) },
    });
    openDatabaseAsync.mockRejectedValue(new Error("SecurityError: Security error when calling GetDirectory"));

    await expect(initializeSqliteDBAsync()).rejects.toThrow("SecurityError");
    expect(openDatabaseAsync).toHaveBeenCalledOnce();
  });
});

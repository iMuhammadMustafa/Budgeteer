import { expect } from "@playwright/test";

import { gotoApp, test } from "../fixtures/app";
import { createAccount, fillTransactionForm, listItem, transactionRow } from "../utils/forms";
import { navigateToAccounts, navigateToAddTransaction, navigateToTransactions } from "../utils/helpers/navigation";

test("@smoke @mobile transaction picker searches preserve typed text and replacements", async ({ page }) => {
  await gotoApp(page);
  await page
    .getByTestId("tab-add-transaction")
    .or(page.getByRole("link", { name: "New Transaction", exact: true }))
    .filter({ visible: true })
    .last()
    .click();

  const name = page.getByTestId("field-name");
  await name.click();
  const search = page.getByTestId("field-name-search");
  await search.pressSequentially("cafe rost shop");
  await search.evaluate((input: HTMLInputElement) => input.setSelectionRange(5, 9));
  await page.keyboard.insertText("roast");
  const useName = page.getByTestId("field-name-commit-text");
  await expect(useName).toHaveText("Use “cafe roast shop”");
  expect(await search.evaluate((input: HTMLInputElement) => input.selectionStart)).toBe(10);
  await expect(search).toHaveAttribute("autocapitalize", "none");
  await expect(search).toHaveAttribute("autocorrect", "off");

  await search.dispatchEvent("keydown", { key: "Enter", isComposing: true });
  await expect(search).toBeFocused();
  await search.press("Enter");
  await expect(name).toHaveText("cafe roast shop");
  await name.click();
  await expect(search).toHaveValue("");
  await search.press("Escape");

  const category = page.getByTestId("field-categoryid");
  await category.click();
  const categorySearch = page.getByTestId("field-categoryid-search");
  await expect(categorySearch).toHaveAttribute("autocapitalize", "none");
  await expect(categorySearch).toHaveAttribute("autocorrect", "off");
  await categorySearch.fill("fuel");
  await page.getByRole("button", { name: "Fuel", exact: true }).click();
  await expect(category).toContainText("Fuel");
});

/**
 * @smoke — focused journeys for both transaction entry modes.
 *
 * The create journeys assert the persisted rows and the account balance, rather
 * than stopping at a successful navigation, so they cover the complete form →
 * repository → balance-reconciliation path.
 */
test.describe("@smoke transaction forms", () => {
  test.beforeEach(async ({ page }) => {
    await gotoApp(page);
  });

  test("single transaction draft is discarded when switching tabs", async ({ page }) => {
    await navigateToAddTransaction(page);
    const amount = page.getByTestId("field-amount-input");
    await expect(amount).toBeVisible();
    const initialAmount = await amount.inputValue();
    await amount.fill("42");

    await navigateToTransactions(page);
    await expect(amount).toHaveCount(0);

    await navigateToAddTransaction(page);
    await expect(amount).toHaveValue(initialAmount);
  });

  test("multiple transaction draft is discarded when leaving through the drawer", async ({ page }) => {
    await navigateToAddTransaction(page);
    await page.getByTestId("tab-Multiple").click();
    const total = page.getByTestId("multi-total-amount-input");
    await expect(total).toBeVisible();
    const initialTotal = await total.inputValue();
    await total.fill("100");

    await navigateToAccounts(page);
    await expect(total).toHaveCount(0);

    await navigateToAddTransaction(page);
    await expect(page.getByTestId("field-amount-input")).toBeVisible();
    await page.getByTestId("tab-Multiple").click();
    await expect(total).toHaveValue(initialTotal);
  });

  test("single transaction form records an expense", async ({ page }) => {
    const stamp = Date.now();
    const account = `Single Form Account ${stamp}`;
    const transaction = `Single Form Expense ${stamp}`;

    await navigateToAccounts(page);
    await createAccount(page, { name: account, categoryName: "Cash", balance: "1000" });

    await navigateToAddTransaction(page);
    await fillTransactionForm(page, {
      type: "Expense",
      amount: "125.50",
      categoryName: "Fuel",
      accountName: account,
      name: transaction,
    });

    await expect(transactionRow(page, transaction)).toBeVisible();
    await navigateToAccounts(page);
    await expect(listItem(page, account)).toContainText("$874.50");
  });

  test("multiple transactions form records a balanced expense group", async ({ page }) => {
    const stamp = Date.now();
    const account = `Multiple Form Account ${stamp}`;
    const firstTransaction = `Multiple Fuel ${stamp}`;
    const secondTransaction = `Multiple Groceries ${stamp}`;

    await navigateToAccounts(page);
    await createAccount(page, { name: account, categoryName: "Cash", balance: "1000" });

    await navigateToAddTransaction(page);
    await page.getByTestId("tab-Multiple").click();
    await expect(page.getByTestId("multi-total-amount")).toBeVisible();

    await page.getByTestId("multi-total-amount-input").fill("100");
    await page.getByTestId("field-accountid").click();
    await page.locator('[data-testid^="field-accountid-option-"]').filter({ hasText: account }).first().click();

    const firstRow = page.getByTestId(/^multi-row-[0-9a-f-]+$/).first();
    await expect(firstRow).toHaveAttribute("data-testid", /^multi-row-[0-9a-f-]+$/);
    const firstRowId = (await firstRow.getAttribute("data-testid"))!;

    await page.getByTestId(`${firstRowId}-amount`).fill("60");
    await page.getByTestId(`${firstRowId}-name`).fill(firstTransaction);
    await page.getByTestId(`${firstRowId}-category`).click();
    await page
      .locator(`[data-testid^="${firstRowId}-category-option-"]`)
      .filter({ hasText: "Fuel" })
      .first()
      .click();

    await expect(page.getByText("⚠ Transactions need to be balanced")).toBeVisible();
    await expect(page.getByTestId("multi-submit")).toBeDisabled();

    await page.getByTestId("btn-add-transaction").click();
    const secondRow = page.getByTestId(/^multi-row-[0-9a-f-]+$/).nth(1);
    await expect(secondRow).toHaveAttribute("data-testid", /^multi-row-[0-9a-f-]+$/);
    const secondRowId = (await secondRow.getAttribute("data-testid"))!;

    // New rows inherit both the remaining amount and the previous category.
    await expect(page.getByTestId(`${secondRowId}-amount`)).toHaveValue("40");
    await expect(page.getByTestId(`${secondRowId}-category`)).toContainText("Fuel");
    await page.getByTestId(`${secondRowId}-name`).fill(secondTransaction);

    await expect(page.getByText("✓ Transactions are balanced")).toBeVisible();
    await expect(page.getByTestId("multi-submit")).toBeEnabled();
    await page.getByTestId("multi-submit").click();
    await page.waitForURL(/\/Transactions/);

    await expect(transactionRow(page, firstTransaction)).toBeVisible();
    await expect(transactionRow(page, secondTransaction)).toBeVisible();
    await navigateToAccounts(page);
    await expect(listItem(page, account)).toContainText("$900.00");
  });

  test("recent transactions have distinct names and can be copied into new transactions", async ({ page }) => {
    const stamp = Date.now();
    const account = `Recent Account ${stamp}`;
    const name = `Recent Expense ${stamp}`;
    await navigateToAccounts(page);
    await createAccount(page, { name: account, categoryName: "Cash", balance: "1000" });
    await navigateToAddTransaction(page);
    await fillTransactionForm(page, {
      type: "Expense", amount: "100", categoryName: "Fuel", accountName: account, name,
    });

    for (let count = 2; count <= 3; count++) {
      await navigateToAddTransaction(page);
      const recent = page.getByTestId("transaction-recents").getByText(name, { exact: true });
      await expect(recent).toHaveCount(1);
      await recent.click();
      await expect(page.getByTestId("field-name")).toContainText(name);
      await expect(page.getByTestId("field-amount-input")).toHaveValue("100");
      await page.getByTestId("btn-form-submit").click();
      await expect(page).toHaveURL(/\/Transactions/);
      await expect(transactionRow(page, name)).toHaveCount(count);
    }
    await navigateToAccounts(page);
    await expect(listItem(page, account)).toContainText("$700.00");
  });
});

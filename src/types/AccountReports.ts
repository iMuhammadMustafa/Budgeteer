// Persisted bit values. Assign new reports a new bit without renumbering existing ones.
export enum AccountReport {
  Balance = 1,
  Income = 2,
  Spending = 4,
  NetFlow = 8,
  SavingsRate = 16,
  Week = 32,
  Calendar = 64,
  CalendarSummary = 128,
  Categories = 256,
  Groups = 512,
  NetWorth = 1024,
  Earnings = 2048,
  Summary = 4096,
}

export const accountReportOptions = [
  { report: AccountReport.Balance, label: "Total balance" },
  { report: AccountReport.Income, label: "Income" },
  { report: AccountReport.Spending, label: "Spending" },
  { report: AccountReport.NetFlow, label: "Net flow" },
  { report: AccountReport.SavingsRate, label: "Savings rate" },
  { report: AccountReport.Week, label: "Week’s expenses" },
  { report: AccountReport.Calendar, label: "Calendar" },
  { report: AccountReport.CalendarSummary, label: "Calendar summary" },
  { report: AccountReport.Categories, label: "Categories" },
  { report: AccountReport.Groups, label: "Groups" },
  { report: AccountReport.NetWorth, label: "Net worth growth" },
  { report: AccountReport.Earnings, label: "Net earnings" },
  { report: AccountReport.Summary, label: "Stats summary" },
] as const;

export function excludesReport(account: { excludefromstats: boolean; excludedreports: number }, report: AccountReport) {
  return account.excludefromstats || (account.excludedreports & report) !== 0;
}

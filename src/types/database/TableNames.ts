export enum TableNames {
  Accounts = "accounts",
  AccountCategories = "accountcategories",
  Transactions = "transactions",
  TransactionCategories = "transactioncategories",
  TransactionGroups = "transactiongroups",
  Configurations = "configurations",
  Recurrings = "recurrings",
  SavingsBuckets = "savingsbuckets",
  TransactionItems = "transactionitems",
}

export enum ViewNames {
  TransactionsView = "transactionsview",
  SearchDistinctTransactions = "search_distincttransactions",
  StatsDailyTransactionsWeek = "stats_dailytransactions_week",
  StatsDailyTransactionsCalendarSummary = "stats_dailytransactions_calendarsummary",
  StatsDailyTransactions = "stats_dailytransactions",
  StatsMonthlyTransactionsTypesIncome = "stats_monthlytransactionstypes_income",
  StatsMonthlyTransactionsTypesSpending = "stats_monthlytransactionstypes_spending",
  StatsMonthlyTransactionsTypesNetFlow = "stats_monthlytransactionstypes_netflow",
  StatsMonthlyTransactionsTypesSavingsRate = "stats_monthlytransactionstypes_savingsrate",
  StatsMonthlyTransactionsTypes = "stats_monthlytransactionstypes",
  StatsMonthlyCategoriesTransactionsGroups = "stats_monthlycategoriestransactions_groups",
  StatsMonthlyCategoriesTransactionsSummary = "stats_monthlycategoriestransactions_summary",
  StatsMonthlyCategoriesTransactions = "stats_monthlycategoriestransactions",
  StatsMonthlyAccountsTransactions = "stats_monthlyaccountstransactions",
  StatsNetWorthGrowth = "stats_networthgrowth",
  StatsIncludedAccountBalance = "stats_includedaccountbalance",
  StatsTotalAccountBalance = "stats_totalaccountbalance",
  ViewAccountsWithRunningBalance = "view_accounts_with_runningbalance",
}

export enum EnumNames {
  AccountTypes = "accounttypes",
  TransactionStatuses = "transactionstatuses",
  TransactionTypes = "transactiontypes",
  RecurringTypes = "recurringtypes",
}

export enum FunctionNames {
  UpdateAccountBalance = "updateaccountbalance",
  ApplyRecurringTransaction = "apply_recurring_transaction",
}

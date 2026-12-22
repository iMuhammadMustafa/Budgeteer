import { ViewNames } from "@/src/types/database/TableNames";
import {
  StatsDailyTransactions,
  StatsMonthlyAccountsTransactions,
  StatsMonthlyCategoriesTransactions,
  StatsMonthlyTransactionsTypes,
  StatsNetWorthGrowth,
  TransactionType,
} from "@/src/types/database/Tables.Types";

export type DailyTransactionsView = ViewNames.StatsDailyTransactions | ViewNames.StatsDailyTransactionsWeek | ViewNames.StatsDailyTransactionsCalendarSummary;

export type MonthlyTransactionsTypesView = ViewNames.StatsMonthlyTransactionsTypes | ViewNames.StatsMonthlyTransactionsTypesIncome | ViewNames.StatsMonthlyTransactionsTypesSpending | ViewNames.StatsMonthlyTransactionsTypesNetFlow | ViewNames.StatsMonthlyTransactionsTypesSavingsRate;

export type MonthlyCategoriesTransactionsView = ViewNames.StatsMonthlyCategoriesTransactions | ViewNames.StatsMonthlyCategoriesTransactionsGroups | ViewNames.StatsMonthlyCategoriesTransactionsSummary;

export interface IStatsRepository {
  getStatsDailyTransactions(
    tenantId: string,
    startDate?: string,
    endDate?: string,
    type?: TransactionType,
    view?: DailyTransactionsView,
  ): Promise<StatsDailyTransactions[]>;

  getStatsMonthlyTransactionsTypes(
    tenantId: string,
    startDate?: string,
    endDate?: string,
    view?: MonthlyTransactionsTypesView,
  ): Promise<StatsMonthlyTransactionsTypes[]>;

  getStatsMonthlyCategoriesTransactions(
    tenantId: string,
    startDate?: string,
    endDate?: string,
    view?: MonthlyCategoriesTransactionsView,
  ): Promise<StatsMonthlyCategoriesTransactions[]>;

  getStatsMonthlyAccountsTransactions(
    tenantId: string,
    startDate?: string,
    endDate?: string,
  ): Promise<StatsMonthlyAccountsTransactions[]>;

  getStatsNetWorthGrowth(tenantId: string, startDate?: string, endDate?: string): Promise<StatsNetWorthGrowth[]>;
}

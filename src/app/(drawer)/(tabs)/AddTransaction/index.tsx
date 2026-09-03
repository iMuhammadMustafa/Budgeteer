import TransactionFormSkeleton from "@/src/components/forms/TransactionFormSkeleton";
import MultipleTransactions from "@/src/components/forms/MultipleTransactions";
import TransactionForm, { initialTransactionState, TransactionFormType } from "@/src/components/forms/TransactionForm";
import { SecondaryTabBar } from "@/src/components/ui";
import { useTransactionService } from "@/src/services/Transactions.Service";
import { useLocalSearchParams } from "expo-router";
import { useMemo } from "react";

export default function AddTransaction() {
  const params = useLocalSearchParams();
  const transaction = params as unknown as TransactionFormType;

  // const id = transaction?.id && !transaction?.accountid && !transaction?.categoryid ? transaction.id : undefined;
  const id = transaction?.id;
  const transactionService = useTransactionService();

  const { data: transactionById, isLoading } = transactionService.useFindById(id);

  const prefilledTransaction = useMemo<TransactionFormType>(() => {
    const asString = (value: unknown) =>
      Array.isArray(value) ? value[0] : typeof value === "string" ? value : undefined;
    const requestedType = asString(params.type);
    const type = (["Expense", "Income", "Transfer"] as const).find(option => option === requestedType);
    return {
      ...initialTransactionState,
      accountid: asString(params.accountid) ?? initialTransactionState.accountid,
      categoryid: asString(params.categoryid) ?? initialTransactionState.categoryid,
      type: type ?? initialTransactionState.type,
    };
  }, [params.accountid, params.categoryid, params.type]);

  if (isLoading) {
    return <TransactionFormSkeleton />;
  }

  const routes = [
    {
      id: 1,
      name: "Single",
      render: () => <TransactionForm transaction={transactionById ?? prefilledTransaction} />,
    },
    {
      id: 2,
      name: "Multiple",
      render: () => <MultipleTransactions transaction={transactionById ?? prefilledTransaction} />,
    },
  ];

  return <SecondaryTabBar mode="inline" tabs={routes} />;
}

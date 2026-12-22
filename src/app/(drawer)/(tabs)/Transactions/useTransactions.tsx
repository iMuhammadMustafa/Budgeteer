import { useQueryClient } from "@tanstack/react-query";
import * as Haptics from "expo-haptics";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { Platform } from "react-native";

import useBackAction from "@/src/utils/useBackAction";

import { TableNames, ViewNames } from "@/src/types/database/TableNames";
import { queryKeys } from "@/src/services/queryKeys";
import { TransactionsView } from "@/src/types/database/Tables.Types";

import { TransactionFilters } from "@/src/types/apis/TransactionFilters";
import { TransactionListRow } from "@/src/types/components/Transactions.types";

import { BatchActionType } from "@/src/components/Transactions/BatchActionConfirmModal";
import { BatchUpdatePayload } from "@/src/components/Transactions/BatchUpdateModal";
import { useTransactionCategoryService } from "@/src/services//TransactionCategories.Service";
import { useAccountService } from "@/src/services/Accounts.Service";
import { BatchUpdateParams, useTransactionService } from "@/src/services/Transactions.Service";
import { duplicateTransaction, groupTransactions } from "@/src/utils/transactions.helper";

/** Filter keys that are internal / pagination-related, never counted as a user-facing filter. */
const NON_FILTER_KEYS = new Set(["offset", "limit", "page", "raw", "isDeleted", "name"]);

const countActiveFilters = (filters: TransactionFilters) =>
  Object.entries(filters).filter(([key, value]) => {
    if (NON_FILTER_KEYS.has(key)) return false;
    if (value === undefined || value === null || value === "") return false;
    if (Array.isArray(value) && value.length === 0) return false;
    return true;
  }).length;

export default function useTransactions() {
  const router = useRouter();
  const queryClient = useQueryClient();

  const params = useLocalSearchParams() as TransactionFilters & { page?: string };
  // `page` is a scroll-depth bookmark for the URL only — it must never reach the query,
  // or every `loadMore` write to the URL would change the query key and restart the list.
  const { page: _pageParam, ...routeFilters } = params;

  // Keep one canonical filter object for the UI and query. Previously the
  // badges/modal used local state while the data query used router params; when
  // Expo Router retained this screen across tab changes those two could diverge.
  const [filters, setFilters] = useState<TransactionFilters>(routeFilters);

  const transactionService = useTransactionService();
  const { data, fetchNextPage, hasNextPage, isFetchingNextPage, status, error, isLoading } =
    transactionService.useFindAllInfinite(filters);
  const transactions = useMemo(() => data?.pages.flatMap(page => page), [data]);

  // Restore roughly how far the user had scrolled: the URL's `page` param tracks how many
  // pages of the infinite query were loaded, so a fresh load of the same URL replays that
  // many `fetchNextPage` calls instead of starting the user back at the very top.
  const targetPageRef = useRef(params.page ? parseInt(params.page, 10) : 1);
  const hydratingRef = useRef(false);
  useEffect(() => {
    if (hydratingRef.current) return;
    const loadedPages = data?.pages.length ?? 0;
    if (loadedPages === 0) return; // wait for the first page to land
    if (loadedPages >= targetPageRef.current) return;
    if (!hasNextPage || isFetchingNextPage) return;

    hydratingRef.current = true;
    fetchNextPage().finally(() => {
      hydratingRef.current = false;
    });
  }, [data?.pages.length, hasNextPage, isFetchingNextPage, fetchNextPage]);

  const transactionCategoriesService = useTransactionCategoryService();
  const accountsService = useAccountService();
  const { data: accounts } = accountsService.useFindAll();
  const { data: categories } = transactionCategoriesService.useFindAll();
  const addMutation = transactionService.useCreate();
  const deleteMutation = transactionService.useDelete();

  const [selectedTransactions, setSelectedTransactions] = useState<TransactionsView[]>([]);
  // Selection mode is fully derived from the selection: entering = first item added,
  // exiting = last item removed. No parallel state/effect to keep in sync.
  const selectionMode = selectedTransactions.length > 0;
  // Latest selection, mirrored for the stable press callbacks to read at click time
  // (kept in an effect so we never assign a ref during render).
  const selectedRef = useRef(selectedTransactions);
  useEffect(() => {
    selectedRef.current = selectedTransactions;
  }, [selectedTransactions]);

  const selectedIds = useMemo(
    () => new Set(selectedTransactions.map(t => t.id)),
    [selectedTransactions],
  );
  const selectedSum = useMemo(
    () => selectedTransactions.reduce((acc, curr) => acc + (curr?.amount ?? 0), 0),
    [selectedTransactions],
  );

  const [showFilters, setShowFilters] = useState(false);
  const [showCalendar, setShowCalendar] = useState(false);

  const [searchText, setSearchText] = useState(params.name ?? "");
  const activeFilterCount = countActiveFilters(filters);
  const [isActionLoading, setIsActionLoading] = useState(false);

  const [confirmAction, setConfirmAction] = useState<BatchActionType | null>(null);
  const [showBatchUpdate, setShowBatchUpdate] = useState(false);
  const [pendingUpdates, setPendingUpdates] = useState<BatchUpdatePayload | null>(null);
  const [updateSummary, setUpdateSummary] = useState("");

  const updateMultipleMutation = transactionService.useUpdateMultipleTransactions();

  // Back/forward navigation can replace the URL while this tab remains mounted.
  // Rehydrate the canonical state whenever the route's user-facing filters
  // change so retained badges always match retained results.
  const routeFilterKey = JSON.stringify(routeFilters);
  useEffect(() => {
    setFilters(routeFilters);
    setSearchText(routeFilters.name ?? "");
    targetPageRef.current = params.page ? Math.max(1, parseInt(params.page, 10) || 1) : 1;
    // routeFilterKey is the stable structural dependency; routeFilters itself is
    // recreated by useLocalSearchParams on some platforms.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [routeFilterKey, params.page]);

  const [actionError, setActionError] = useState("");
  const openConfirmModal = (actionType: BatchActionType) => {
    setActionError("");
    setConfirmAction(actionType);
  };
  const closeConfirmModal = () => setConfirmAction(null);

  // Single pass over the flat transaction list → the row model the FlatList renders.
  // O(1) transfer pairing via a by-id map (replaces the old per-item O(n) `.find`),
  // day grouping/totals from `groupTransactions`, and hiding of the positive-amount
  // transfer side happens here at flatten time (was a `null` render inside the item).
  const rows = useMemo<TransactionListRow[]>(() => {
    const list = transactions ?? [];
    const transactionsById = new Map<string, TransactionsView>();
    for (const t of list) {
      if (t.id) transactionsById.set(t.id, t);
    }

    const grouped = groupTransactions(list);
    const out: TransactionListRow[] = [];
    for (const day of Object.keys(grouped)) {
      out.push({ kind: "header", key: `d:${day}`, day, amount: grouped[day].amount });
      for (const t of grouped[day].transactions) {
        const transferTransaction = t.transferid ? transactionsById.get(t.transferid) : undefined;
        // Hide the positive-amount side of a transfer when its paired counterpart is
        // present in the list (when filtering by account only one side may exist).
        if (t.type === "Transfer" && (t.amount ?? 0) > 0 && transferTransaction) continue;
        out.push({ kind: "transaction", key: `t:${t.id}`, transaction: t, transferTransaction });
      }
    }
    return out;
  }, [transactions]);

  const clearSelection = useCallback(() => {
    setSelectedTransactions([]);
  }, []);

  const copyTransactions = async () => {
    setIsActionLoading(true);

    try {
      for (let item of selectedTransactions) {
        const newTransaction = duplicateTransaction(item);

        await addMutation.mutateAsync(newTransaction, {
          onSuccess: async () => {
            console.log({ message: "Transaction Created Successfully", type: "success" });
            await queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
            await queryClient.invalidateQueries({ queryKey: queryKeys.transactions.viewAll });
            await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
          },
        });
      }
    } catch (error) {
      console.log({ message: "Error creating transactions", type: "error" });
    } finally {
      setIsActionLoading(false);
      clearSelection();
      closeConfirmModal();
    }
  };

  const deleteSelection = async () => {
    setIsActionLoading(true);
    try {
      for (let item of selectedTransactions) {
        await deleteMutation.mutateAsync(
          { id: item.id!, item: item as any },
          {
            onSuccess: () => {
              console.log({ message: "Transaction Deleted Successfully", type: "success" });
            },
          },
        );
      }
    } finally {
      setIsActionLoading(false);
      clearSelection();
      closeConfirmModal();
    }
  };

  const handleBatchUpdateSubmit = (updates: BatchUpdatePayload, summary: string) => {
    setPendingUpdates(updates);
    setUpdateSummary(summary);
    setShowBatchUpdate(false);
    openConfirmModal("update");
  };

  const executeBatchUpdate = async () => {
    if (!pendingUpdates || isActionLoading) return;
    setActionError("");

    setIsActionLoading(true);
    try {
      const params: BatchUpdateParams = {
        transactions: selectedTransactions,
        updates: pendingUpdates,
      };
      await updateMultipleMutation.mutateAsync(params);
      clearSelection();
      closeConfirmModal();
      setPendingUpdates(null);
      setUpdateSummary("");
    } catch (error) {
      setActionError(error instanceof Error ? error.message : "Unable to update transactions. Please try again.");
    } finally {
      setIsActionLoading(false);
    }
  };

  const executeConfirmedAction = async () => {
    switch (confirmAction) {
      case "delete":
        await deleteSelection();
        break;
      case "duplicate":
        await copyTransactions();
        break;
      case "update":
        await executeBatchUpdate();
        break;
    }
  };

  const handlePress = useCallback(
    (item: TransactionsView, _transferItem?: TransactionsView) => {
      if (selectedRef.current.length > 0) {
        // In selection mode, short press selects/deselects (deselecting the last
        // item empties the array, so `selectionMode` derives back to false).
        if (Platform.OS !== "web") Haptics.selectionAsync();
        setSelectedTransactions(prev =>
          prev.some(i => i.id === item.id) ? prev.filter(t => t.id !== item.id) : [...prev, item],
        );
      } else {
        // Outside selection mode, navigate to transaction details.
        router.push({ pathname: `/AddTransaction`, params: item as any });
      }
    },
    [router],
  );

  const handleLongPress = useCallback(
    (item: TransactionsView, transferItem?: TransactionsView) => {
      // Already selecting: a long-press is just another toggle (delegate once —
      // the old code toggled AND re-appended, double-adding the item).
      if (selectedRef.current.length > 0) {
        handlePress(item, transferItem);
        return;
      }
      if (Platform.OS !== "web") Haptics.selectionAsync();
      setSelectedTransactions(prev => (prev.some(i => i.id === item.id) ? prev : [...prev, item]));
    },
    [handlePress],
  );

  const refreshTransactions = async () => {
    // resetInfiniteQueryPagination();
    // await queryClient.removeQueries({ queryKey: queryKeys.transactions.viewAll, exact: false });
    await queryClient.invalidateQueries({ queryKey: queryKeys.transactions.viewAll, exact: false });
    await queryClient.invalidateQueries({ queryKey: queryKeys.transactions.all });
    await queryClient.invalidateQueries({ queryKey: queryKeys.accounts.all });
  };
  const resetInfiniteQueryPagination = (): void => {
    queryClient.setQueryData([ViewNames.TransactionsView], (oldData: any) => {
      if (!oldData) return undefined;

      return {
        ...oldData,
        pages: oldData.pages.slice(0, 1),
        pageParams: oldData.pageParams.slice(0, 1),
      };
    });
  };

  const loadMore = () => {
    if (hasNextPage && !isFetchingNextPage) {
      fetchNextPage()
        .then(result => {
          const loadedPages = result.data?.pages.length;
          if (loadedPages) {
            targetPageRef.current = loadedPages;
            // Shallow update so a reload of this URL restores roughly this scroll depth
            // without re-navigating or disturbing the current scroll position.
            router.setParams({ page: String(loadedPages) } as any);
          }
        })
        .catch(error => {
          console.error("Error loading more transactions:", error);
        });
    }
  };

  // Handle search submission
  const handleSearchSubmit = (formValues: any) => {
    setShowFilters(false);

    if (formValues) {
      const { page: _page, offset: _offset, limit: _limit, ...nextFilters } = formValues;
      targetPageRef.current = 1;
      setFilters(nextFilters);
      router.replace({ pathname: "/Transactions", params: nextFilters as any });
    } else {
      // If no values, just close the modal
      router.replace({ pathname: "/Transactions" });
    }
  };

  // Handle search reset
  const handleSearchReset = () => {
    // Clear filters
    setFilters({});
    setSearchText("");
    targetPageRef.current = 1;

    // Reset URL params
    router.replace({ pathname: "/Transactions" });

    // Close filter panel
    setShowFilters(false);

  };

  // Handle removing a single filter
  const handleRemoveFilter = (key: keyof TransactionFilters) => {
    const updatedFilters = { ...filters };
    delete updatedFilters[key];
    setFilters(updatedFilters);
    if (key === "name") setSearchText("");
    targetPageRef.current = 1;

    // Always use replace so the removed key is actually dropped from the URL
    // (router.setParams only merges — it never deletes keys)
    const visibleKeys = Object.keys(updatedFilters).filter(
      k =>
        !["offset", "limit", "page", "raw", "isDeleted"].includes(k) &&
        updatedFilters[k as keyof TransactionFilters] !== undefined,
    );

    if (visibleKeys.length === 0) {
      router.replace({ pathname: "/Transactions" });
    } else {
      router.replace({ pathname: "/Transactions", params: updatedFilters as any });
    }
  };

  // Inline header search: reflects into `filters`/URL after a short debounce so
  // every keystroke doesn't trigger a refetch + URL rewrite.
  const searchDebounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const handleSearchTextChange = (text: string) => {
    setSearchText(text);
    if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    searchDebounceRef.current = setTimeout(() => {
      if (text.trim()) {
        const updatedFilters = { ...filters, name: text.trim() };
        setFilters(updatedFilters);
        targetPageRef.current = 1;
        router.replace({ pathname: "/Transactions", params: updatedFilters as any });
      } else {
        handleRemoveFilter("name");
        return;
      }
    }, 400);
  };
  useEffect(() => {
    return () => {
      if (searchDebounceRef.current) clearTimeout(searchDebounceRef.current);
    };
  }, []);

  const [showSplitModal, setShowSplitModal] = useState(false);

  const isAnyModalOpen = showSplitModal || showBatchUpdate || confirmAction !== null || showFilters;
  const backAction = useCallback((): boolean => {
    // When a modal is open, let the modal's own back handler claim Escape — otherwise
    // selection-mode would consume it and the modal would never receive the event.
    if (isAnyModalOpen) return false;
    if (selectionMode) {
      clearSelection();
      return true;
    }
    return false;
  }, [isAnyModalOpen, selectionMode, clearSelection]);
  useBackAction(selectionMode, backAction);

  return {
    transactions,
    error,
    isLoading,
    isFetchingNextPage,
    rows,
    selectionMode,
    selectedTransactions,
    selectedIds,
    selectedSum,
    isActionLoading,
    backAction,
    handlePress,
    handleLongPress,
    clearSelection,
    deleteSelection,
    copyTransactions,
    refreshTransactions,
    filters,
    setFilters,
    showCalendar,
    setShowCalendar,
    showFilters,
    setShowFilters,
    searchText,
    handleSearchTextChange,
    activeFilterCount,
    params,
    accounts,
    categories,
    status,
    loadMore,
    handleSearchSubmit,
    handleSearchReset,
    handleRemoveFilter,
    // Modal states and handlers
    confirmAction,
    openConfirmModal,
    closeConfirmModal,
    actionError,
    showBatchUpdate,
    setShowBatchUpdate,
    updateSummary,
    handleBatchUpdateSubmit,
    executeConfirmedAction,
    showSplitModal,
    setShowSplitModal,
  };
}

import { View } from "react-native";

import { AccountSelecterDropdown, Button, GroupedInput, ResponsiveModal } from "@/src/components/ui";
import type { Account } from "@/src/types/database/Tables.Types";

interface AccountTransferModalProps {
  visible: boolean;
  destinationAccount: Account | null;
  accounts: Account[] | undefined;
  amount: number;
  onAmountChange: (amount: number) => void;
  sourceAccountId: string | null;
  onSourceAccountChange: (id: string | null) => void;
  onSubmit: () => void;
  onClose: () => void;
  isSubmitting: boolean;
}

/** Shared transfer experience used by both the account list and detail page. */
export default function AccountTransferModal({
  visible,
  destinationAccount,
  accounts,
  amount,
  onAmountChange,
  sourceAccountId,
  onSourceAccountChange,
  onSubmit,
  onClose,
  isSubmitting,
}: AccountTransferModalProps) {
  return (
    <ResponsiveModal
      visible={visible}
      onClose={onClose}
      title={`Transfer to ${destinationAccount?.name ?? ""}`}
      size="lg"
      scrollable={false}
    >
      <View className="gap-3 p-2">
        <GroupedInput
          inputTestID="transfer-amount-input"
          placeholder="Amount"
          amount={amount}
          mode="plus"
          allowNegativeFlip={false}
          onChange={onAmountChange}
        />
        <AccountSelecterDropdown
          label="From"
          selectedValue={sourceAccountId}
          onSelect={item => onSourceAccountChange(item?.id ?? null)}
          accounts={accounts?.filter(account => account.id !== destinationAccount?.id)}
          isModal
          groupBy="group"
        />
        <Button
          label={isSubmitting ? "Transferring…" : "Submit Transfer"}
          onPress={onSubmit}
          disabled={!sourceAccountId || !amount || isSubmitting}
          testID="transfer-submit-btn"
        />
      </View>
    </ResponsiveModal>
  );
}

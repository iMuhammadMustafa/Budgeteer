import { useState } from "react";
import { View } from "react-native";
import dayjs from "dayjs";
import { Button, GroupedInput, ResponsiveModal, Text } from "@/src/components/ui";
import { Recurring } from "@/src/types/database/Tables.Types";
import { useRecurringService } from "@/src/services/Recurrings.Service";

/** Mounted per action so an amount or error cannot leak into the next confirmation. */
export default function RecurringActionModal({ recurring, action, onClose }: {
  recurring: Recurring;
  action: "execute" | "skip";
  onClose: () => void;
}) {
  const service = useRecurringService();
  const execute = service.useExecuteRecurring();
  const skip = service.useSkipRecurring();
  const [amount, setAmount] = useState(recurring.amount ?? 0);
  const [error, setError] = useState("");
  const busy = execute.isPending || skip.isPending;
  const needsAmount = !recurring.amount || recurring.isamountflexible === true;
  const confirm = async () => {
    if (busy) return;
    setError("");
    try {
      if (action === "skip") await skip.mutateAsync({ recurring });
      else await execute.mutateAsync({ recurring, overrides: {
        amount: needsAmount ? amount : recurring.amount ?? undefined,
        date: recurring.isdateflexible ? dayjs().toISOString() : undefined,
      } });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Unable to complete this action. Please try again.");
    }
  };
  return (
    <ResponsiveModal visible onClose={onClose} dismissable={!busy}
      title={action === "skip" ? "Skip occurrence?" : "Execute recurring?"} size="sm">
      <View className="gap-4">
        <Text>{action === "skip"
          ? `Skip the next occurrence of “${recurring.name}” without creating a transaction?`
          : `Create a transaction for “${recurring.name}”?`}</Text>
        {action === "execute" && needsAmount ? <GroupedInput
          mode={recurring.type === "Income" ? "plus" : "minus"} amount={amount} onChange={setAmount}
          inputTestID="recurring-execute-amount-input" /> : null}
        {error ? <Text className="text-danger">{error}</Text> : null}
        <View className="flex-row gap-3">
          <Button label="Cancel" variant="secondary" onPress={onClose} disabled={busy} testID="btn-recurring-cancel" />
          <Button label={busy ? "Applying…" : action === "skip" ? "Skip occurrence" : "Execute"}
            onPress={confirm} disabled={busy || (action === "execute" && needsAmount && (!Number.isFinite(amount) || amount === 0))}
            testID="btn-recurring-confirm" />
        </View>
      </View>
    </ResponsiveModal>
  );
}

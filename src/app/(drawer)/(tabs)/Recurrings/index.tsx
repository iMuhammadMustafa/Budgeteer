import { useState } from "react";
import { View } from "react-native";
import RecurringActionModal from "@/src/components/recurrings/RecurringActionModal";

import { Recurring } from "@/src/types/database/Tables.Types";
import { IconButton, MyTab, Text as ThemedText } from "@/src/components/ui";
import RecurringForm, { initialRecurringState } from "@/src/components/forms/RecurringForm";
import { RecurringDetails } from "@/src/components/recurrings/RecurringStatusBadges";
import { queryKeys } from "@/src/services/queryKeys";
import { useRecurringService } from "@/src/services/Recurrings.Service";

export default function RecurringsScreen() {
  const recurringsService = useRecurringService();
  const [pending, setPending] = useState<{ item: Recurring; action: "execute" | "skip" } | null>(null);

  return (
    <>
      <MyTab
        customRenderItem={item => (
          <View className="flex-1">
            <ThemedText variant="label" className="flex-1 font-semibold mb-1">
              {item.name}
            </ThemedText>
            <RecurringDetails item={item} />
          </View>
        )}
        title="Recurring Transactions"
        detailHref={"/Recurrings/"}
        queryKey={queryKeys.recurrings.all}
        service={recurringsService}
        initialState={initialRecurringState}
        UpsertModal={item => <RecurringForm recurring={item} />}
        icons={false}
        customAction={item => {
          const canSkip = !item.isdateflexible && !!item.nextoccurrencedate && !!item.recurrencerule;
          return (
            <>
              <IconButton
                icon="Check"
                variant="ghost"
                size="sm"
                haptic="light"
                onPress={() => setPending({ item, action: "execute" })}
                accessibilityLabel="Execute recurring"
                testID={`btn-execute-recurring-${item.id}`}
              />
              <IconButton
                icon="SkipForward"
                variant="ghost"
                size="sm"
                haptic="warning"
                onPress={() => setPending({ item, action: "skip" })}
                disabled={!canSkip}
                accessibilityLabel="Skip this occurrence"
                testID={`btn-skip-recurring-${item.id}`}
              />
            </>
          );
        }}
      />

      {pending && <RecurringActionModal recurring={pending.item} action={pending.action} onClose={() => setPending(null)} />}
    </>
  );
}

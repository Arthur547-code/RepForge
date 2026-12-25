// src/app/(app)/history/[sessionId].tsx
import { useLocalSearchParams } from "expo-router";
import { HistoryDetailScreen } from "@/features/history/screens/HistoryDetailScreen";

export default function HistoryDetailRoute() {
  const { sessionId } = useLocalSearchParams<{ sessionId: string }>();

  return <HistoryDetailScreen sessionId={sessionId ?? ""} />;
}

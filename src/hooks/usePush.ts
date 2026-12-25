import { useMutation, useQuery } from "@tanstack/react-query";
import { queryClient } from "@/api/queryClient";
import { reportError } from "@/lib/interface";
import { getPushState, subscribeToPush, unsubscribeFromPush } from "@/lib/pushNotifications";

const KEY = ["pushState"];

/** Whether this device gets reminders. `change` must run from a tap or click. */
export function usePush() {
  const { data: state } = useQuery({
    queryKey: KEY,
    queryFn: getPushState,
    networkMode: "always",
  });
  const { mutate: change, isPending } = useMutation({
    mutationFn: (on: boolean) => (on ? subscribeToPush() : unsubscribeFromPush()),
    onError: reportError,
    onSettled: () => queryClient.invalidateQueries({ queryKey: KEY }),
  });
  return { state, change, isPending };
}

import { useMutation, type QueryKey } from "@tanstack/react-query";
import { queryClient } from "@/api/queryClient";

/** A write to a cached list. It shows at once and is undone if the server refuses it. */
export function useOptimisticList<Item, Input>(
  queryKey: QueryKey,
  request: (input: Input) => Promise<unknown>,
  apply: (items: Item[], input: Input) => Item[]
) {
  const mutationKey = ["write", ...queryKey];
  return useMutation({
    mutationKey,
    mutationFn: request,
    onMutate: async (input: Input) => {
      await queryClient.cancelQueries({ queryKey });
      const previous = queryClient.getQueryData<Item[]>(queryKey);
      queryClient.setQueryData<Item[]>(queryKey, (items) => items && apply(items, input));
      return { previous };
    },
    onError: (_error, _input, context) => {
      if (context?.previous) queryClient.setQueryData(queryKey, context.previous);
    },
    onSettled: () => {
      // Refetching while another write runs would briefly show it undone.
      if (queryClient.isMutating({ mutationKey }) === 1) {
        void queryClient.invalidateQueries({ queryKey });
      }
    },
  });
}

/** Puts the listed ids in the given order and leaves every other item in place. */
export function reordered<Item extends { _id: string }>(items: Item[], orderedIds: string[]) {
  const byId = new Map(items.map((item) => [item._id, item]));
  const ids = orderedIds.filter((id) => byId.has(id));
  const moving = new Set(ids);
  let next = 0;
  return items.map((item) => (moving.has(item._id) ? byId.get(ids[next++])! : item));
}

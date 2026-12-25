import { useMemo } from "react";
import { useMutation, useMutationState, useQuery } from "@tanstack/react-query";
import { CREATE_TODO, isUnsentCreate, queuedCreate } from "@/lib/offlineQueue";
import { useOptimisticList } from "@/lib/optimistic";
import api from "./axiosInstance";
import { queryClient } from "./queryClient";

export const TODOS_KEY = ["todos"] as const;

export interface Todo {
  _id: string;
  text: string;
  completed: boolean;
  createdAt: string;
  /** Set only on todos the server has not stored yet. */
  sync?: "queued" | "failed";
}

type NewTodo = Pick<Todo, "_id" | "text" | "createdAt">;
type TodoChange = Partial<Pick<Todo, "text" | "completed">> & { _id: string };

// ── Requests ──────────────────────────────────────────────────────────

export async function getTodos() {
  const res = await api.get<Todo[]>("/api/todos/");
  return res.data;
}

async function postTodo({ _id, text }: NewTodo) {
  const res = await api.post<Todo>("/api/todos/", { _id, text });
  return res.data;
}

export async function deleteTodo(id: string) {
  await api.delete("/api/todos/", { data: { _id: id } });
}

export async function updateTodo(change: TodoChange) {
  await api.put("/api/todos/", change);
}

// ── Cache ─────────────────────────────────────────────────────────────

function setTodos(update: (todos: Todo[]) => Todo[]) {
  queryClient.setQueryData<Todo[]>(TODOS_KEY, (todos) => todos && update(todos));
}

queryClient.setMutationDefaults(CREATE_TODO, {
  ...queuedCreate,
  mutationFn: postTodo,
  onSuccess: (created: Todo) => {
    setTodos((todos) =>
      todos.some((todo) => todo._id === created._id) ? todos : [created, ...todos]
    );
    void queryClient.invalidateQueries({ queryKey: TODOS_KEY });
  },
});

// ── Hooks ─────────────────────────────────────────────────────────────

/** Todos from the server, with the ones still waiting to be sent on top. */
export function useTodos() {
  const query = useQuery({ queryKey: TODOS_KEY, queryFn: getTodos });
  const queued = useMutationState({
    filters: { mutationKey: CREATE_TODO, predicate: isUnsentCreate },
    select: (mutation): Todo => ({
      ...(mutation.state.variables as NewTodo),
      completed: false,
      sync: mutation.state.status === "error" ? "failed" : "queued",
    }),
  });

  const data = useMemo(() => {
    if (queued.length === 0) return query.data;
    const stored = query.data ?? [];
    const waiting = queued.filter((todo) => !stored.some(({ _id }) => _id === todo._id));
    return [...waiting.reverse(), ...stored];
  }, [query.data, queued]);

  return { ...query, data };
}

/** Returns the id of the new todo. It is listed at once and sent when possible. */
export function useCreateTodo() {
  const { mutate } = useMutation<Todo, Error, NewTodo>({ mutationKey: CREATE_TODO });
  return (text: string) => {
    const _id = crypto.randomUUID();
    mutate({ _id, text, createdAt: new Date().toISOString() });
    return _id;
  };
}

export function useUpdateTodo() {
  return useOptimisticList<Todo, TodoChange>(TODOS_KEY, updateTodo, (todos, change) =>
    todos.map((todo) => (todo._id === change._id ? { ...todo, ...change } : todo))
  );
}

export function useDeleteTodo() {
  return useOptimisticList<Todo, string>(TODOS_KEY, deleteTodo, (todos, id) =>
    todos.filter((todo) => todo._id !== id)
  );
}

import { QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { Toaster } from "sonner";
import { afterEach, beforeEach, expect, test, vi } from "vitest";
import api from "@/api/axiosInstance";
import { queryClient } from "@/api/queryClient";
import type { Todo } from "@/api/todos";
import TodoList from "./TodoList";

vi.mock("@/api/axiosInstance", () => ({
  default: { get: vi.fn(), post: vi.fn(), put: vi.fn() },
}));

let stored: Todo[];
const todo = (_id: string, text: string, completed = false): Todo => ({
  _id,
  text,
  completed,
  createdAt: "",
});
const boxes = () => screen.getAllByRole("checkbox").map((box) => box.textContent);

beforeEach(async () => {
  stored = [todo("1", "water the plants", true), todo("2", "buy milk")];
  vi.mocked(api.get).mockImplementation(async () => ({ data: stored }));
  vi.mocked(api.post).mockImplementation(async (_url, data) => {
    stored = [{ ...todo("", ""), ...(data as Partial<Todo>) }, ...stored];
    return { data: stored[0] };
  });
  vi.mocked(api.put).mockImplementation(async (_url, change) => {
    const { _id } = change as Todo;
    stored = stored.map((t) => (t._id === _id ? { ...t, ...(change as Todo) } : t));
  });
  render(
    <QueryClientProvider client={queryClient}>
      <TodoList />
      <Toaster />
    </QueryClientProvider>
  );
  await screen.findByText("buy milk");
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  vi.clearAllMocks();
});

test("open todos come first and a tap marks one as done", async () => {
  expect(boxes()).toEqual(["buy milk", "water the plants"]);
  expect(screen.getByText("1 open")).toBeInTheDocument();

  fireEvent.click(screen.getByRole("checkbox", { name: "buy milk" }));
  await waitFor(() => expect(screen.getByRole("checkbox", { name: "buy milk" })).toBeChecked());
  expect(api.put).toHaveBeenCalledExactlyOnceWith("/api/todos/", { _id: "2", completed: true });
});

test("a new todo is trimmed, listed, and leaves the field ready for the next one", async () => {
  const input = screen.getByLabelText("add a todo");
  fireEvent.change(input, { target: { value: "  call Kim " } });
  fireEvent.submit(input);
  expect(await screen.findByRole("checkbox", { name: "call Kim" })).toBeInTheDocument();
  expect(input).toHaveValue("");
  expect(input).toHaveFocus();

  fireEvent.submit(input);
  expect(api.post).toHaveBeenCalledOnce();
});

test("editing saves on leaving the field, Escape keeps the old text", async () => {
  const edit = (value: string) => {
    fireEvent.click(screen.getByLabelText("edit buy milk"));
    const input = screen.getByLabelText("edit todo");
    fireEvent.change(input, { target: { value } });
    return input;
  };
  fireEvent.keyDown(edit("buy nothing"), { key: "Escape" });
  expect(screen.getByText("buy milk")).toBeInTheDocument();
  expect(api.put).not.toHaveBeenCalled();

  fireEvent.blur(edit("buy oat milk"));
  expect(await screen.findByText("buy oat milk")).toBeInTheDocument();
  expect(api.put).toHaveBeenCalledExactlyOnceWith("/api/todos/", {
    _id: "2",
    text: "buy oat milk",
  });
});

test("a refused change goes back and says so", async () => {
  vi.mocked(api.put).mockRejectedValueOnce(new Error("refused"));
  fireEvent.click(screen.getByRole("checkbox", { name: "buy milk" }));
  await waitFor(() => expect(document.querySelector("[data-sonner-toast]")).toBeInTheDocument());
  await waitFor(() => expect(screen.getByRole("checkbox", { name: "buy milk" })).not.toBeChecked());
});

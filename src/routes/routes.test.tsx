import { IsRestoringProvider, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AxiosError } from "axios";
import { MemoryRouter, useLocation } from "react-router-dom";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import * as auth from "@/api/auth";
import { queryClient } from "@/api/queryClient";
import { AUTH_KEY } from "@/lib/session";
import AppRoute from "./routes";

vi.mock("@/layout/AppLayout", () => ({ default: () => <main>private workspace</main> }));
vi.mock("@/components/ui/sonner", () => ({ Toaster: () => null }));

function Address() {
  const { pathname, search, hash } = useLocation();
  return <span data-testid="address">{pathname + search + hash}</span>;
}

function routes(path: string, restoring = false) {
  return (
    <QueryClientProvider client={queryClient}>
      <IsRestoringProvider value={restoring}>
        <MemoryRouter initialEntries={[path]}>
          <Address />
          <AppRoute />
        </MemoryRouter>
      </IsRestoringProvider>
    </QueryClientProvider>
  );
}

function address() {
  return screen.getByTestId("address").textContent;
}

beforeEach(() => {
  vi.spyOn(auth, "GetMe").mockResolvedValue("owner");
  vi.spyOn(auth, "Login").mockResolvedValue(undefined);
  vi.spyOn(auth, "WakeBackend").mockResolvedValue(undefined);
  vi.stubGlobal(
    "ResizeObserver",
    class {
      observe() {}
      disconnect() {}
    }
  );
  Object.defineProperty(document, "elementFromPoint", { configurable: true, value: () => null });
});
afterEach(() => {
  cleanup();
  queryClient.clear();
  localStorage.removeItem("lively-session");
  Reflect.deleteProperty(document, "elementFromPoint");
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

it.each(["/eden", "/notes/a?s=school", "/vault/work/plan.md#links"])(
  "keeps %s in the address while restoring the session",
  async (path) => {
    const app = render(routes(path, true));
    expect(screen.getByRole("status")).toHaveTextContent("checking session");
    expect(address()).toBe(path);
    expect(screen.queryByText("private workspace")).not.toBeInTheDocument();
    expect(auth.GetMe).not.toHaveBeenCalled();
    app.rerender(routes(path));
    expect(await screen.findByText("private workspace")).toBeVisible();
    expect(address()).toBe(path);
    expect(auth.WakeBackend).not.toHaveBeenCalled();
  }
);

it("returns to the requested note and section after the sixth digit", async () => {
  const path = "/notes/a?s=school#reading";
  queryClient.setQueryData(AUTH_KEY, null);
  vi.mocked(auth.WakeBackend).mockRejectedValueOnce(new Error("unreachable"));
  render(routes(path));
  const code = await screen.findByLabelText("enter your code");
  expect(address()).toBe("/");
  fireEvent.change(code, { target: { value: "73501" } });
  expect(auth.Login).not.toHaveBeenCalled();
  fireEvent.change(code, { target: { value: "735018" } });
  expect(await screen.findByText("private workspace")).toBeVisible();
  expect(auth.Login).toHaveBeenCalledExactlyOnceWith("735018");
  expect(address()).toBe(path);
});

it("clears rejected digits and observes the server's retry delay", async () => {
  queryClient.setQueryData(AUTH_KEY, null);
  const locked = new AxiosError("locked");
  locked.response = {
    status: 429,
    headers: { "retry-after": "87" },
  } as unknown as AxiosError["response"];
  vi.mocked(auth.Login).mockRejectedValueOnce(new Error("wrong")).mockRejectedValueOnce(locked);
  render(routes("/"));
  const code = screen.getByLabelText("enter your code");
  fireEvent.change(code, { target: { value: "100100" } });
  expect(await screen.findByText(/wrong code/)).toBeVisible();
  expect(code).toHaveValue("");
  fireEvent.change(code, { target: { value: "200200" } });
  expect(await screen.findByText(/try again in 8[6-8]s/)).toBeVisible();
  expect(code).toBeDisabled();
});

it.each([
  ["/", "/notes"],
  ["/home", "/notes"],
  ["/home?view=eden", "/eden"],
  ["/notebook", "/eden"],
])("resolves %s to %s for a signed-in owner", async (path, target) => {
  queryClient.setQueryData(AUTH_KEY, "owner");
  render(routes(path));
  expect(await screen.findByText("private workspace")).toBeVisible();
  expect(address()).toBe(target);
});

it("redirects the old denied page to login", async () => {
  queryClient.setQueryData(AUTH_KEY, null);
  render(routes("/denied"));
  expect(await screen.findByLabelText("enter your code")).toBeVisible();
  expect(address()).toBe("/");
});

it("shows not found for an unknown path", () => {
  render(routes("/missing"));
  expect(screen.getByRole("heading", { name: /not found/ })).toBeVisible();
  expect(address()).toBe("/missing");
});

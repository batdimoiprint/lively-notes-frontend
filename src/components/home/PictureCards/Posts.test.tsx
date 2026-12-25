import { QueryClientProvider } from "@tanstack/react-query";
import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { AxiosError, type AxiosResponse } from "axios";
import { afterEach, expect, test, vi } from "vitest";
import { Toaster } from "sonner";
import { createIgUsername } from "@/api/igUsername";
import { runActorForUsername, type IGPost } from "@/api/post";
import { queryClient } from "@/api/queryClient";
import Posts from "./Posts";

vi.mock("@/api/igUsername");
vi.mock("@/api/post", async (original) => ({
  ...(await original<typeof import("@/api/post")>()),
  runActorForUsername: vi.fn(),
}));
vi.mock("@/api/axiosInstance", () => ({ default: { get: vi.fn(async () => ({ data: posts })) } }));

let posts: IGPost[] = [];
const refused = (status: number, message: string) =>
  new AxiosError("", "", undefined, undefined, {
    status,
    data: { message },
  } as AxiosResponse);

function open() {
  render(
    <QueryClientProvider client={queryClient}>
      <Posts />
      <Toaster />
    </QueryClientProvider>
  );
}
function add(name: string) {
  fireEvent.change(screen.getByLabelText("instagram account"), { target: { value: name } });
  fireEvent.click(screen.getByLabelText("add account"));
}

afterEach(() => {
  vi.clearAllMocks();
  queryClient.clear();
  posts = [];
});

test("says so when there are no posts", async () => {
  open();
  expect(await screen.findByText("no posts yet")).toBeInTheDocument();
});

test("an account that is on the list already can fetch its posts again", async () => {
  vi.mocked(createIgUsername).mockRejectedValue(refused(409, "igUsername already exists"));
  open();
  add(" @Nasa ");
  expect(await screen.findByText("posts of @nasa added")).toBeInTheDocument();
  expect(runActorForUsername).toHaveBeenCalledExactlyOnceWith("nasa");
  expect(screen.getByLabelText("instagram account")).toHaveValue("");
});

test("keeps the name and explains when the posts did not arrive", async () => {
  vi.mocked(runActorForUsername).mockRejectedValue(refused(404, "No posts found."));
  open();
  add("nasa");
  expect(await screen.findByText(/is on your list.*No posts found/)).toBeInTheDocument();
  await waitFor(() => expect(screen.getByLabelText("instagram account")).toHaveValue("nasa"));
});

test("shows the photo of a post without the ones next to it", async () => {
  const url = (id: string) => `https://res.cloudinary.com/x/image/upload/v1/${id}.jpg`;
  posts = [
    {
      _id: "1",
      postID: 1,
      caption: "launch",
      url: "https://www.instagram.com/p/1/",
      likesCount: 1200,
      ownerUsername: "nasa",
      cloudinaryPics: ["a", "b"].map((id) => ({ public_id: id, secure_url: url(id) })),
    },
  ];
  vi.spyOn(Math, "random").mockReturnValue(0);
  open();
  const card = await screen.findByLabelText("post by nasa");
  const image = () => card.querySelector("img")!.getAttribute("src");
  expect(card.querySelectorAll("img")).toHaveLength(1);
  expect(image()).toMatch(/f_auto\/q_auto\/c_auto,g_auto,h_600,w_600\/v1\/a\.jpg$/);
  fireEvent.click(screen.getByLabelText("next photo"));
  expect(image()).toMatch(/\/b\.jpg$/);
  fireEvent.click(screen.getByLabelText("next photo"));
  expect(image()).toMatch(/\/a\.jpg$/);
});

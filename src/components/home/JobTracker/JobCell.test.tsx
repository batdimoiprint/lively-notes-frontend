import { act, fireEvent, render, screen } from "@testing-library/react";
import { expect, test, vi } from "vitest";
import type { JobApplication } from "@/api/jobApplications";
import { JobCell, type JobColumn } from "./JobCell";

const job: JobApplication = {
  _id: "1",
  company: "Google",
  position: "Engineer",
  dateApplied: "2026-08-01",
  status: "applied",
  link: "https://example.com/a-long-job-application-link-that-exceeds-the-table-cell-width",
  stages: [],
  createdAt: "",
  updatedAt: "",
};
const column = (field: JobColumn["field"], more: Partial<JobColumn> = {}): JobColumn => ({
  field,
  label: field,
  className: "",
  ...more,
});
const saved = () => vi.fn().mockResolvedValue(undefined);

test("truncates a long link while retaining the full editable value", () => {
  render(<JobCell job={job} save={saved()} column={column("link")} />);

  const input = screen.getByRole("textbox");
  expect(input).toHaveValue(job.link);
  expect(input).toHaveAttribute("title", job.link);
  expect(input).toHaveClass("truncate");
});

test("keeps what is being typed when the job changes elsewhere", async () => {
  const save = saved();
  const cell = { save, column: column("position") };
  const { rerender } = render(<JobCell job={job} {...cell} />);
  const input = screen.getByRole("textbox");

  fireEvent.change(input, { target: { value: "Staff Engineer" } });
  rerender(<JobCell job={{ ...job, company: "Alphabet", position: "Manager" }} {...cell} />);
  expect(screen.getByRole("textbox")).toBe(input);
  expect(input).toHaveValue("Staff Engineer");

  await act(async () => fireEvent.blur(input));
  expect(save).toHaveBeenCalledExactlyOnceWith({ _id: "1", position: "Staff Engineer" });
});

test("keeps the text when it could not be saved, so it can be sent again", async () => {
  const save = vi.fn().mockRejectedValueOnce(new Error("refused")).mockResolvedValue(undefined);
  render(<JobCell job={job} save={save} column={column("position")} />);
  const input = screen.getByRole("textbox");

  fireEvent.change(input, { target: { value: "Staff Engineer" } });
  await act(async () => fireEvent.blur(input));
  expect(input).toHaveValue("Staff Engineer");
  await act(async () => fireEvent.blur(input));
  expect(save).toHaveBeenCalledTimes(2);
});

test("an unchanged or emptied required cell is not saved", async () => {
  const save = saved();
  render(<JobCell job={job} save={save} column={column("company", { required: true })} />);
  const input = screen.getByRole("textbox");

  for (const value of ["Google ", " "]) {
    fireEvent.change(input, { target: { value } });
    await act(async () => fireEvent.blur(input));
    expect(input).toHaveValue("Google");
  }
  expect(save).not.toHaveBeenCalled();
});

test("a cleared rank is stored as no rank", async () => {
  const save = saved();
  const rank = column("preferredRank", { type: "number" });
  render(<JobCell job={{ ...job, preferredRank: 3 }} save={save} column={rank} />);
  const input = screen.getByRole("spinbutton");

  fireEvent.change(input, { target: { value: "" } });
  await act(async () => fireEvent.blur(input));
  expect(save).toHaveBeenCalledExactlyOnceWith({ _id: "1", preferredRank: null });
});

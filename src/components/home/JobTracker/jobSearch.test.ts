import { describe, expect, test } from "vitest";
import type { JobApplication } from "@/api/jobApplications";
import { filterJobs, sortJobs } from "./jobSearch";

const job = (company: string, more: Partial<JobApplication> = {}): JobApplication => ({
  _id: company,
  company,
  position: "Engineer",
  dateApplied: "2026-08-01",
  status: "applied",
  stages: [],
  createdAt: "",
  updatedAt: "",
  ...more,
});
const names = (jobs: JobApplication[]) => jobs.map(({ company }) => company).join(" ");

const jobs = [
  job("beta", { preferredRank: 10, status: "viewed" }),
  job("Alpha", { preferredRank: null, link: "alpha.example" }),
  job("gamma", { preferredRank: 2, stages: [{ id: "1", title: "Phone screen" }] }),
];

describe("filterJobs", () => {
  test("the search also looks at stages", () => {
    expect(names(filterJobs(jobs, " phone ", {}))).toBe("gamma");
  });

  test("every column filter has to match, and an empty one matches all", () => {
    expect(names(filterJobs(jobs, "", { position: "engin", preferredRank: "" }))).toBe(
      "beta Alpha gamma"
    );
    expect(names(filterJobs(jobs, "", { position: "engin", preferredRank: "2" }))).toBe("gamma");
    expect(names(filterJobs(jobs, "", { link: "ALPHA", status: "viewed" }))).toBe("");
  });
});

describe("sortJobs", () => {
  test("text ignores upper case", () => {
    expect(names(sortJobs(jobs, { field: "company", down: false }))).toBe("Alpha beta gamma");
  });

  test("ranks sort as numbers, with unranked jobs last in both directions", () => {
    expect(names(sortJobs(jobs, { field: "preferredRank", down: false }))).toBe("gamma beta Alpha");
    expect(names(sortJobs(jobs, { field: "preferredRank", down: true }))).toBe("beta gamma Alpha");
  });
});

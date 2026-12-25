import type { JobApplication } from "@/api/jobApplications";

/** The parts of a job that have a column in the table. */
export type JobField = Exclude<keyof JobApplication, "_id" | "stages" | "createdAt" | "updatedAt">;
export type JobFilters = Partial<Record<JobField, string>>;
export interface JobSort {
  field: JobField;
  down: boolean;
}

export function matchesJobSearch(job: JobApplication, query: string): boolean {
  const normalizedQuery = query.trim().toLocaleLowerCase();

  if (!normalizedQuery) return true;

  const searchableValues = [
    job.company,
    job.position,
    job.dateApplied,
    job.preferredRank != null ? String(job.preferredRank) : null,
    job.status,
    job.link,
    job.reference,
    job.notes,
    ...job.stages.flatMap((stage) => [stage.title, stage.link, stage.body]),
  ];

  return searchableValues.some((value) => value?.toLocaleLowerCase().includes(normalizedQuery));
}

const textOf = (job: JobApplication, field: JobField) => String(job[field] ?? "");

function matchesFilter(job: JobApplication, field: JobField, filter = "") {
  const wanted = filter.trim().toLocaleLowerCase();
  const value = textOf(job, field).toLocaleLowerCase();
  return !wanted || (field === "status" ? value === wanted : value.includes(wanted));
}

export function filterJobs(jobs: JobApplication[], query: string, filters: JobFilters) {
  const fields = Object.keys(filters) as JobField[];
  return jobs.filter(
    (job) =>
      matchesJobSearch(job, query) &&
      fields.every((field) => matchesFilter(job, field, filters[field]))
  );
}

/** Jobs without a value stay at the end in both directions. */
export function sortJobs(jobs: JobApplication[], { field, down }: JobSort) {
  return [...jobs].sort((a, b) => {
    const [first, second] = [textOf(a, field), textOf(b, field)];
    if (!first || !second) return Number(!first) - Number(!second);
    const order = first.localeCompare(second, undefined, { numeric: true, sensitivity: "base" });
    return down ? -order : order;
  });
}

import { useMutation, useQuery } from "@tanstack/react-query";
import { useOptimisticList } from "@/lib/optimistic";
import api from "./axiosInstance";
import { queryClient } from "./queryClient";

const JOBS_KEY = ["jobApplications"];

export type JobStatus =
  | "to-apply"
  | "applied"
  | "screening"
  | "interview"
  | "offer"
  | "rejected"
  | "withdrawn"
  | "viewed"
  | "ghosted";

export const JOB_STATUS_OPTIONS: { value: JobStatus; label: string }[] = [
  { value: "to-apply", label: "To apply" },
  { value: "applied", label: "Applied" },
  { value: "screening", label: "Screening" },
  { value: "interview", label: "Interview" },
  { value: "offer", label: "Offer" },
  { value: "rejected", label: "Rejected" },
  { value: "withdrawn", label: "Withdrawn" },
  { value: "viewed", label: "Viewed" },
  { value: "ghosted", label: "Ghosted" },
];

export const JOB_STATUS_LABELS: Record<JobStatus, string> = Object.fromEntries(
  JOB_STATUS_OPTIONS.map((o) => [o.value, o.label])
) as Record<JobStatus, string>;

export interface JobStage {
  id: string;
  title: string;
  link?: string;
  body?: string;
}

export interface JobApplication {
  _id: string;
  company: string;
  position: string;
  dateApplied: string; // "YYYY-MM-DD"
  preferredRank?: number | null;
  status: JobStatus;
  link?: string;
  reference?: string;
  notes?: string;
  stages: JobStage[];
  createdAt: string;
  updatedAt: string;
}

export interface CreateJobApplicationInput {
  company: string;
  position: string;
  dateApplied: string;
  preferredRank?: number | null;
  status: JobStatus;
  link?: string;
  reference?: string;
  notes?: string;
  stages?: JobStage[];
}

export interface UpdateJobApplicationInput {
  _id: string;
  company?: string;
  position?: string;
  dateApplied?: string;
  preferredRank?: number | null;
  status?: JobStatus;
  link?: string;
  reference?: string;
  notes?: string;
  stages?: JobStage[];
}

// ── API functions ─────────────────────────────────────────────────────

export async function getJobApplications(): Promise<JobApplication[]> {
  const res = await api.get<JobApplication[]>("/api/job-applications");
  return res.data;
}

export async function createJobApplication(
  input: CreateJobApplicationInput
): Promise<JobApplication> {
  const res = await api.post<JobApplication>("/api/job-applications", input);
  return res.data;
}

export async function updateJobApplication(input: UpdateJobApplicationInput): Promise<unknown> {
  const res = await api.patch("/api/job-applications", input);
  return res.data;
}

export async function deleteJobApplication(id: string): Promise<unknown> {
  const res = await api.delete("/api/job-applications", { data: { _id: id } });
  return res.data;
}

// ── React Query hooks ─────────────────────────────────────────────────

export function useJobApplications() {
  return useQuery({ queryKey: JOBS_KEY, queryFn: getJobApplications });
}

export function useCreateJob() {
  return useMutation({
    mutationFn: createJobApplication,
    onSuccess: () => queryClient.invalidateQueries({ queryKey: JOBS_KEY }),
  });
}

export function useUpdateJob() {
  return useOptimisticList<JobApplication, UpdateJobApplicationInput>(
    JOBS_KEY,
    updateJobApplication,
    (jobs, change) => jobs.map((job) => (job._id === change._id ? { ...job, ...change } : job))
  );
}

export function useDeleteJob() {
  return useOptimisticList<JobApplication, string>(JOBS_KEY, deleteJobApplication, (jobs, id) =>
    jobs.filter((job) => job._id !== id)
  );
}

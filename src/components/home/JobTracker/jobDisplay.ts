import type { JobStatus } from "@/api/jobApplications";

export const STATUS_COLORS: Record<JobStatus, string> = {
  "to-apply": "text-primary",
  applied: "text-foreground",
  viewed: "text-pending",
  screening: "text-pending",
  interview: "text-primary",
  offer: "text-primary font-bold",
  rejected: "text-destructive",
  withdrawn: "text-muted-foreground",
  ghosted: "text-muted-foreground",
};

export function normalizeUrl(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export function formatDateApplied(dateKey: string): string {
  const [y, m, d] = dateKey.split("-").map(Number);
  return new Date(y, m - 1, d).toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

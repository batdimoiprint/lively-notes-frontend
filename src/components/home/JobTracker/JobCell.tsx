import { useState, type ChangeEvent, type KeyboardEvent } from "react";
import { ExternalLink } from "lucide-react";
import { toast } from "sonner";
import {
  JOB_STATUS_OPTIONS,
  type JobApplication,
  type JobStatus,
  type UpdateJobApplicationInput,
} from "@/api/jobApplications";
import { reportError } from "@/lib/interface";
import { cn } from "@/lib/utils";
import { normalizeUrl, STATUS_COLORS } from "./jobDisplay";
import type { JobField } from "./jobSearch";

export type SaveJob = (change: UpdateJobApplicationInput) => Promise<unknown>;

export interface JobColumn {
  field: JobField;
  label: string;
  /** The kind of input. Text cells grow with their content. */
  type?: "date" | "number" | "status";
  required?: boolean;
  className: string;
}

interface Props {
  job: JobApplication;
  save: SaveJob;
}

export function StatusSelect({ job, save, className }: Props & { className?: string }) {
  return (
    <select
      aria-label={`status of ${job.company}`}
      className={cn("rounded-sm bg-transparent", STATUS_COLORS[job.status], className)}
      value={job.status}
      onChange={(event) =>
        void save({ _id: job._id, status: event.target.value as JobStatus }).catch(reportError)
      }
    >
      {JOB_STATUS_OPTIONS.map(({ value, label }) => (
        <option key={value} value={value}>
          {label.toLowerCase()}
        </option>
      ))}
    </select>
  );
}

/**
 * A table cell that is edited in place. What is typed stays until it is saved,
 * also when the job changes on another device or the server refuses it.
 */
export function JobCell({ job, save, column }: Props & { column: JobColumn }) {
  const { field, label, type, required } = column;
  const value = String(job[field] ?? "");
  const [draft, setDraft] = useState<string>();

  async function commit() {
    if (draft === undefined) return;
    const next = draft.trim();
    if (required && !next) {
      toast.error(`${label} cannot be empty`);
      return setDraft(undefined);
    }
    try {
      if (next !== value)
        await save({ _id: job._id, [field]: type === "number" ? Number(next) || null : next });
      // Typing may have gone on while this was saved.
      setDraft((current) => (current === draft ? undefined : current));
    } catch (error) {
      reportError(error);
    }
  }

  const props = {
    "aria-label": `${label} of ${job.company}`,
    value: draft ?? value,
    className: cn(
      "min-h-8 w-full rounded-sm bg-transparent px-2 py-1.5",
      draft !== undefined && "bg-secondary"
    ),
    onChange: (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) =>
      setDraft(event.target.value),
    onBlur: commit,
    onKeyDown: (event: KeyboardEvent<HTMLElement>) => {
      const element = event.currentTarget;
      if (event.key === "Escape") {
        event.stopPropagation();
        setDraft(undefined);
        // Leaves after the old value is back, so nothing is saved.
        requestAnimationFrame(() => element.blur());
      }
      if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing) {
        event.preventDefault();
        element.blur();
      }
    },
  };

  if (type === "status") return <StatusSelect job={job} save={save} className="h-8 w-full px-1" />;
  if (type) return <input {...props} type={type} min={type === "number" ? 1 : undefined} />;
  if (field !== "link")
    return (
      <textarea
        {...props}
        rows={1}
        className={cn(props.className, "block field-sizing-content resize-none break-words")}
      />
    );
  return (
    <div className="flex">
      <input {...props} title={value} className={cn(props.className, "truncate")} />
      {value && (
        <a
          href={normalizeUrl(value)}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`open the posting of ${job.company}`}
          className="action icon min-h-8 w-8"
        >
          <ExternalLink size={14} />
        </a>
      )}
    </div>
  );
}

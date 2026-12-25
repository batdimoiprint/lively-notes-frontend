import type { FormEvent, InputHTMLAttributes } from "react";
import { toast } from "sonner";
import {
  JOB_STATUS_OPTIONS,
  useCreateJob,
  useUpdateJob,
  type CreateJobApplicationInput,
  type JobApplication,
} from "@/api/jobApplications";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { dateKey } from "@/lib/dates";
import { reportError } from "@/lib/interface";
import { cn } from "@/lib/utils";
import type { JobField } from "./jobSearch";

interface JobFormDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  /** When given, the dialog edits this job instead of adding a new one. */
  job?: JobApplication;
}

export default function JobFormDialog({ open, onOpenChange, job }: JobFormDialogProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sheet max-w-lg">
        <DialogTitle>{job ? "edit job" : "add job"}</DialogTitle>
        {/* Mounted when the dialog opens, so it never shows the values of an earlier job. */}
        <JobForm job={job} onDone={() => onOpenChange(false)} />
      </DialogContent>
    </Dialog>
  );
}

interface FieldProps extends InputHTMLAttributes<HTMLInputElement> {
  name: JobField;
  label: string;
}

function Field({ label, className, ...props }: FieldProps) {
  return (
    <label className={cn("flex min-w-0 flex-1 flex-col gap-1", className)}>
      <span className="muted text-xs">{label}</span>
      <input className="field" {...props} />
    </label>
  );
}

function JobForm({ job, onDone }: { job?: JobApplication; onDone: () => void }) {
  const create = useCreateJob();
  const update = useUpdateJob();
  const isPending = create.isPending || update.isPending;

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { preferredRank, ...fields } = Object.fromEntries(new FormData(event.currentTarget));
    const input = {
      ...fields,
      preferredRank: Number(preferredRank) || null,
    } as CreateJobApplicationInput;
    const options = {
      onError: reportError,
      onSuccess: () => {
        toast.success(job ? "job saved" : "job added");
        onDone();
      },
    };
    if (job) update.mutate({ _id: job._id, ...input }, options);
    else create.mutate(input, options);
  }

  return (
    <form className="flex flex-col gap-3" onSubmit={submit}>
      <Field name="company" label="company" required autoFocus defaultValue={job?.company} />
      <Field name="position" label="position" required defaultValue={job?.position} />
      <div className="flex gap-3">
        <Field
          name="dateApplied"
          label="applied on"
          type="date"
          required
          defaultValue={job?.dateApplied ?? dateKey()}
        />
        <label className="flex min-w-0 flex-1 flex-col gap-1">
          <span className="muted text-xs">status</span>
          <select name="status" className="field" defaultValue={job?.status ?? "applied"}>
            {JOB_STATUS_OPTIONS.map(({ value, label }) => (
              <option key={value} value={value}>
                {label.toLowerCase()}
              </option>
            ))}
          </select>
        </label>
      </div>
      <Field name="link" label="link" inputMode="url" defaultValue={job?.link} />
      <div className="flex gap-3">
        <Field name="reference" label="reference" defaultValue={job?.reference} />
        <Field
          name="preferredRank"
          label="rank"
          type="number"
          min={1}
          placeholder="none"
          className="max-w-24"
          defaultValue={job?.preferredRank ?? ""}
        />
      </div>
      <label className="flex flex-col gap-1">
        <span className="muted text-xs">notes</span>
        <textarea name="notes" rows={3} className="field resize-y" defaultValue={job?.notes} />
      </label>
      <div className="flex justify-end gap-2 pt-1">
        <button type="button" className="action px-3" onClick={onDone}>
          cancel
        </button>
        <Button disabled={isPending}>{isPending ? "saving…" : job ? "save" : "add"}</Button>
      </div>
    </form>
  );
}

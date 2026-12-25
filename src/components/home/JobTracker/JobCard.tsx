import { memo } from "react";
import { ExternalLink, Pencil, Trash2 } from "lucide-react";
import { useDeleteJob, useUpdateJob, type JobApplication } from "@/api/jobApplications";
import { useUndoDelete } from "@/hooks/useUndoDelete";
import { StatusSelect } from "./JobCell";
import { formatDateApplied, normalizeUrl } from "./jobDisplay";
import StageList from "./StageList";

interface JobCardProps {
  job: JobApplication;
  onEdit: (job: JobApplication) => void;
}

/** A job on screens that are too narrow for the table. */
function JobCard({ job, onEdit }: JobCardProps) {
  const { mutateAsync: save } = useUpdateJob();
  const { remove } = useUndoDelete("job deleted", useDeleteJob().mutateAsync);
  return (
    <article
      data-row={job._id}
      data-version={job.updatedAt}
      className="row entry border-b py-2 pr-1 pl-4"
    >
      <div className="flex items-start">
        <div className="min-w-0 flex-1 pt-2 leading-snug [overflow-wrap:anywhere]">
          <h3 className="font-semibold">{job.company}</h3>
          <p className="muted text-[13px]">{job.position}</p>
        </div>
        {job.link && (
          <a
            href={normalizeUrl(job.link)}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={`open the posting of ${job.company}`}
            className="action icon max-md:size-11"
          >
            <ExternalLink size={15} />
          </a>
        )}
        <button
          className="action icon"
          aria-label={`edit ${job.company}`}
          onClick={() => onEdit(job)}
        >
          <Pencil size={15} />
        </button>
        <button
          className="action icon hover:text-destructive"
          aria-label={`delete ${job.company}`}
          onClick={() => remove(job._id)}
        >
          <Trash2 size={15} />
        </button>
      </div>
      <p className="muted flex flex-wrap items-center gap-x-4 text-xs">
        <StatusSelect job={job} save={save} className="-ml-1 min-h-10 px-1 text-xs!" />
        <time dateTime={job.dateApplied}>{formatDateApplied(job.dateApplied)}</time>
        {job.preferredRank != null && (
          <span className="text-pending">{`rank #${job.preferredRank}`}</span>
        )}
        {job.reference && <span>via {job.reference}</span>}
      </p>
      {job.notes && (
        <p className="muted pr-3 pb-1 text-[13px] [overflow-wrap:anywhere] whitespace-pre-wrap">
          {job.notes}
        </p>
      )}
      <StageList job={job} />
    </article>
  );
}

export default memo(JobCard);

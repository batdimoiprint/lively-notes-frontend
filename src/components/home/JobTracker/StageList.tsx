import { useState, type FormEvent } from "react";
import { ExternalLink, Pencil, Plus, X } from "lucide-react";
import { toast } from "sonner";
import { useUpdateJob, type JobApplication, type JobStage } from "@/api/jobApplications";
import { reportError } from "@/lib/interface";
import { normalizeUrl } from "./jobDisplay";

/** The interview steps of a job. */
export default function StageList({ job }: { job: JobApplication }) {
  const { mutate, isPending } = useUpdateJob();
  // The id of the stage being edited, or "new".
  const [editing, setEditing] = useState<string>();

  function save(stages: JobStage[], onSuccess: () => void) {
    mutate({ _id: job._id, stages }, { onError: reportError, onSuccess });
  }
  const close = () => setEditing(undefined);

  function remove(id: string) {
    const before = job.stages;
    save(
      before.filter((stage) => stage.id !== id),
      () =>
        toast("stage deleted", {
          action: { label: "undo", onClick: () => save(before, close) },
        })
    );
  }

  return (
    <div>
      <ol>
        {job.stages.map((stage, index) =>
          editing === stage.id ? (
            <li key={stage.id}>
              <StageForm
                stage={stage}
                isPending={isPending}
                onCancel={close}
                onSave={(next) =>
                  save(
                    job.stages.map((s) => (s.id === next.id ? next : s)),
                    close
                  )
                }
              />
            </li>
          ) : (
            <li key={stage.id} className="entry flex items-start gap-1">
              <span className="muted w-6 shrink-0 pt-2 text-xs">{index + 1}.</span>
              <div className="min-w-0 flex-1 py-1.5 text-[13px] [overflow-wrap:anywhere]">
                {stage.link ? (
                  <a
                    href={normalizeUrl(stage.link)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="text-primary"
                  >
                    {stage.title} <ExternalLink size={12} className="inline" />
                  </a>
                ) : (
                  stage.title
                )}
                {stage.body && <p className="muted whitespace-pre-wrap">{stage.body}</p>}
              </div>
              <button
                className="action icon"
                aria-label={`edit stage ${stage.title}`}
                disabled={isPending}
                onClick={() => setEditing(stage.id)}
              >
                <Pencil size={14} />
              </button>
              <button
                className="action icon hover:text-destructive"
                aria-label={`delete stage ${stage.title}`}
                disabled={isPending}
                onClick={() => remove(stage.id)}
              >
                <X size={15} />
              </button>
            </li>
          )
        )}
      </ol>
      {editing === "new" ? (
        <StageForm
          isPending={isPending}
          onCancel={close}
          onSave={(stage) => save([...job.stages, stage], close)}
        />
      ) : (
        <button className="action -ml-2 text-xs" onClick={() => setEditing("new")}>
          <Plus size={14} />
          add stage
        </button>
      )}
    </div>
  );
}

interface FormProps {
  stage?: JobStage;
  isPending: boolean;
  onSave: (stage: JobStage) => void;
  onCancel: () => void;
}

function StageForm({ stage, isPending, onSave, onCancel }: FormProps) {
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const fields = new FormData(event.currentTarget);
    const read = (name: string) => String(fields.get(name)).trim();
    onSave({
      id: stage?.id ?? crypto.randomUUID(),
      title: read("title"),
      link: read("link") || undefined,
      body: read("body") || undefined,
    });
  }

  return (
    <form className="entry flex flex-col gap-2 py-2 pr-3" onSubmit={submit}>
      <input
        name="title"
        autoFocus
        required
        pattern=".*\S.*"
        aria-label="stage"
        placeholder="stage, for example phone screen"
        className="field"
        defaultValue={stage?.title}
      />
      <input
        name="link"
        aria-label="link"
        placeholder="link, optional"
        className="field"
        defaultValue={stage?.link}
      />
      <textarea
        name="body"
        rows={2}
        aria-label="details"
        placeholder="details, optional"
        className="field resize-y"
        defaultValue={stage?.body}
      />
      <div className="flex justify-end gap-1">
        <button type="button" className="action px-3" onClick={onCancel}>
          cancel
        </button>
        <button className="action text-primary px-3" disabled={isPending}>
          {stage ? "save" : "add"}
        </button>
      </div>
    </form>
  );
}

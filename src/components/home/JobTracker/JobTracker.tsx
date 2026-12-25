import { memo, useCallback, useMemo, useState } from "react";
import { ArrowDown, ArrowUp, ListOrdered, Trash2, X } from "lucide-react";
import {
  JOB_STATUS_OPTIONS,
  useDeleteJob,
  useJobApplications,
  useUpdateJob,
  type JobApplication,
} from "@/api/jobApplications";
import AddButton from "@/components/AddButton";
import Pane from "@/components/Pane";
import QueryStatus from "@/components/QueryStatus";
import SearchLine from "@/components/SearchLine";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useMediaQuery } from "@/hooks/use-media-query";
import { useRowMotion } from "@/hooks/useRowMotion";
import { useUndoDelete } from "@/hooks/useUndoDelete";
import { cn } from "@/lib/utils";
import JobCard from "./JobCard";
import { JobCell, type JobColumn, type SaveJob } from "./JobCell";
import JobFormDialog from "./JobFormDialog";
import { filterJobs, sortJobs, type JobField, type JobFilters, type JobSort } from "./jobSearch";
import StageList from "./StageList";

const NO_JOBS: JobApplication[] = [];

// The buttons of a row stay in sight while the table scrolls sideways.
const ACTIONS = "bg-card sticky right-0 shadow-[-1px_0_0_var(--border)]";

const COLUMNS: JobColumn[] = [
  { field: "company", label: "company", required: true, className: "min-w-32" },
  { field: "position", label: "position", required: true, className: "min-w-40" },
  { field: "preferredRank", label: "rank", type: "number", className: "w-20 min-w-20" },
  {
    field: "dateApplied",
    label: "applied",
    type: "date",
    required: true,
    className: "w-38 min-w-38",
  },
  { field: "status", label: "status", type: "status", className: "w-32 min-w-32" },
  { field: "link", label: "link", className: "min-w-36" },
  { field: "reference", label: "reference", className: "min-w-28" },
  { field: "notes", label: "notes", className: "min-w-44" },
];

interface FilterProps {
  column: JobColumn;
  value?: string;
  onChange: (value: string) => void;
  className?: string;
}

function Filter({ column: { label, type }, value = "", onChange, className }: FilterProps) {
  const props = {
    "aria-label": `filter by ${label}`,
    value,
    className: cn("bg-secondary h-8 w-full rounded-sm px-2 font-normal", className),
    onChange: (event: { target: { value: string } }) => onChange(event.target.value),
  };
  if (type !== "status")
    return <input {...props} type={type ?? "text"} placeholder={type ? "#" : "filter"} />;
  return (
    <select {...props}>
      <option value="">any status</option>
      {JOB_STATUS_OPTIONS.map(({ value, label }) => (
        <option key={value} value={value}>
          {label.toLowerCase()}
        </option>
      ))}
    </select>
  );
}

interface RowProps {
  job: JobApplication;
  save: SaveJob;
  remove: (id: string) => void;
  onStages: (id: string) => void;
}

const JobRow = memo(function JobRow({ job, save, remove, onStages }: RowProps) {
  return (
    <tr className="group hover:bg-secondary border-b align-top">
      {COLUMNS.map((column) => (
        <td key={column.field} className="border-r p-0.5">
          <JobCell job={job} save={save} column={column} />
        </td>
      ))}
      <td className={cn(ACTIONS, "group-hover:bg-secondary p-0.5 whitespace-nowrap")}>
        <button
          className="action min-h-8 min-w-10 text-xs"
          aria-label={`${job.stages.length} stages of ${job.company}`}
          title="stages"
          onClick={() => onStages(job._id)}
        >
          <ListOrdered size={15} />
          {job.stages.length || ""}
        </button>
        <button
          className="action icon hover:text-destructive min-h-8"
          aria-label={`delete ${job.company}`}
          onClick={() => remove(job._id)}
        >
          <Trash2 size={15} />
        </button>
      </td>
    </tr>
  );
});

export default function JobTracker() {
  const wide = useMediaQuery("(min-width:1024px)");
  const query = useJobApplications();
  const { mutateAsync: save } = useUpdateJob();
  const { hidden, remove } = useUndoDelete("job deleted", useDeleteJob().mutateAsync);
  const [search, setSearch] = useState("");
  const [filters, setFilters] = useState<JobFilters>({});
  const [sort, setSort] = useState<JobSort>();
  const [form, setForm] = useState<{ job?: JobApplication }>();
  const [stagesOf, setStagesOf] = useState<string>();

  const edit = useCallback((job: JobApplication) => setForm({ job }), []);

  const jobs = useMemo(
    () => (query.data ?? NO_JOBS).filter(({ _id }) => !hidden.has(_id)),
    [query.data, hidden]
  );
  const found = useMemo(() => {
    const matching = filterJobs(jobs, search, filters);
    return sort ? sortJobs(matching, sort) : matching;
  }, [jobs, search, filters, sort]);
  const cards = useRowMotion(found);
  const staged = jobs.find(({ _id }) => _id === stagesOf);
  const filtered = !!search.trim() || Object.values(filters).some(Boolean);

  const filter = (field: JobField) => ({
    value: filters[field],
    onChange: (value: string) => setFilters((prev) => ({ ...prev, [field]: value })),
  });
  // Up, down, and back to the order of the server: newest application first.
  const nextSort = (field: JobField) =>
    setSort(
      sort?.field !== field ? { field, down: false } : sort.down ? undefined : { field, down: true }
    );
  function reset() {
    setSearch("");
    setFilters({});
  }

  const empty = query.data && !found.length && (
    <div className="empty">{filtered ? "no matching jobs" : "no jobs yet"}</div>
  );

  return (
    <Pane title="jobs" main>
      <SearchLine label="search jobs" placeholder="search jobs" value={search} onChange={setSearch}>
        <kbd className="hidden px-2 md:inline">/</kbd>
      </SearchLine>
      <QueryStatus query={query} label="jobs" />
      <div className="line muted min-h-10 pl-4 text-xs">
        <span role="status" className="mr-auto">
          {filtered && `${found.length} of `}
          {jobs.length} {jobs.length === 1 ? "job" : "jobs"}
        </span>
        {!wide && (
          <>
            <Filter
              column={COLUMNS[4]}
              {...filter("status")}
              className="h-10 w-auto text-xs! md:h-8"
            />
            <select
              aria-label="sort by"
              className="bg-secondary h-10 rounded-sm px-2 text-xs! md:h-8"
              value={sort ? `${sort.field} ${sort.down}` : ""}
              onChange={({ target: { value } }) => {
                const [field, down] = value.split(" ");
                setSort(value ? { field: field as JobField, down: down === "true" } : undefined);
              }}
            >
              <option value="">newest</option>
              <option value="dateApplied false">oldest</option>
              {["company", "position", "preferredRank", "status"].map((name) => (
                <option key={name} value={`${name} false`}>
                  {COLUMNS.find(({ field }) => field === name)!.label}
                </option>
              ))}
            </select>
          </>
        )}
        {filtered && (
          <button className="action" onClick={reset}>
            <X size={14} />
            clear
          </button>
        )}
      </div>
      {wide ? (
        <div className="scroll">
          <table className="w-full border-collapse text-left text-[13px]">
            <thead className="bg-card sticky top-0 z-10">
              <tr>
                {COLUMNS.map(({ field, label, className }) => {
                  const active = sort?.field === field;
                  const Arrow = sort?.down ? ArrowDown : ArrowUp;
                  return (
                    <th
                      key={field}
                      aria-sort={active ? (sort.down ? "descending" : "ascending") : undefined}
                      className={cn("border-r p-0.5", className)}
                    >
                      <button
                        className={cn(
                          "action min-h-8 w-full justify-between",
                          active && "text-primary"
                        )}
                        onClick={() => nextSort(field)}
                      >
                        {label}
                        {active && <Arrow size={14} />}
                      </button>
                    </th>
                  );
                })}
                <th className={cn(ACTIONS, "w-22")}>
                  <span className="sr-only">stages and delete</span>
                </th>
              </tr>
              <tr className="border-input border-b">
                {COLUMNS.map((column) => (
                  <th key={column.field} className="border-r p-1">
                    <Filter column={column} {...filter(column.field)} />
                  </th>
                ))}
                <th className={ACTIONS} />
              </tr>
            </thead>
            <tbody>
              {found.map((job) => (
                <JobRow
                  key={job._id}
                  job={job}
                  save={save}
                  remove={remove}
                  onStages={setStagesOf}
                />
              ))}
            </tbody>
          </table>
          {empty}
        </div>
      ) : (
        <div className="scroll relative pb-20 md:pb-0" ref={cards}>
          {found.map((job) => (
            <JobCard key={job._id} job={job} onEdit={edit} />
          ))}
          {empty}
        </div>
      )}
      <AddButton label="add job" onClick={() => setForm({})} />
      <JobFormDialog open={!!form} onOpenChange={() => setForm(undefined)} job={form?.job} />
      <Dialog open={!!staged} onOpenChange={() => setStagesOf(undefined)}>
        <DialogContent className="max-w-lg">
          <DialogTitle className="pr-8">stages of {staged?.company}</DialogTitle>
          {staged && <StageList job={staged} />}
        </DialogContent>
      </Dialog>
    </Pane>
  );
}

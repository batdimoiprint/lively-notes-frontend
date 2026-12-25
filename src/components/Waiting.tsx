import { discardCreate, resumeCreates } from "@/lib/offlineQueue";
export default function Waiting({ id, state }: { id: string; state: "queued" | "failed" }) {
  return (
    <div className="text-pending flex flex-wrap items-center gap-x-3 text-xs" role="status">
      {state === "queued" ? (
        "waiting to send"
      ) : (
        <>
          <span className="text-destructive">failed</span>
          <button className="action underline" onClick={resumeCreates}>
            send again
          </button>
          <button className="action text-destructive" onClick={() => discardCreate(id)}>
            discard
          </button>
        </>
      )}
    </div>
  );
}

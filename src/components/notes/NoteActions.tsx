import { useState } from "react";
import { ArrowDown, ArrowUp, Ellipsis, Trash2 } from "lucide-react";
import { useDeleteNote } from "@/lib/noteDrafts";
import { reportError } from "@/lib/interface";
import { type Section } from "@/api/sections";
import {
  DropdownMenu,
  DropdownMenuTrigger,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuLabel,
} from "@/components/ui/dropdown-menu";

export type NoteActionsProps = {
  id: string;
  section: string;
  sections: Section[];
  close: () => void;
  move: (section: string) => void;
  up?: () => void;
  down?: () => void;
};
export default function NoteActions({
  id,
  section,
  sections,
  close,
  move,
  up,
  down,
}: NoteActionsProps) {
  const [confirm, setConfirm] = useState(false);
  const deletion = useDeleteNote();
  if (confirm)
    return (
      <div className="ml-auto flex items-center gap-1 text-xs">
        <button
          className="action text-destructive"
          disabled={deletion.isPending}
          onClick={() => deletion.mutate(id, { onSuccess: close, onError: reportError })}
        >
          {deletion.isPending ? "deleting…" : "delete note?"}
        </button>
        <button className="action" autoFocus onClick={() => setConfirm(false)}>
          cancel
        </button>
      </div>
    );
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button className="action icon" aria-label="note actions">
          <Ellipsis size={20} />
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-52">
        <DropdownMenuItem disabled={!up} onSelect={up}>
          <ArrowUp />
          move up
        </DropdownMenuItem>
        <DropdownMenuItem disabled={!down} onSelect={down}>
          <ArrowDown />
          move down
        </DropdownMenuItem>
        {sections.length > 1 && (
          <>
            <DropdownMenuSeparator />
            <DropdownMenuLabel className="muted text-xs">move to</DropdownMenuLabel>
            {sections
              .filter((s) => s._id !== section)
              .map((s) => (
                <DropdownMenuItem key={s._id} onSelect={() => move(s._id)}>
                  <span className="truncate">{s.title}</span>
                </DropdownMenuItem>
              ))}
          </>
        )}
        <DropdownMenuSeparator />
        <DropdownMenuItem variant="destructive" onSelect={() => setConfirm(true)}>
          <Trash2 />
          delete
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

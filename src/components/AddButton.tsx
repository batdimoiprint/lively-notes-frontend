import { Plus } from "lucide-react";

interface Props {
  label: string;
  shortcut?: string;
  onClick: () => void;
}

/** Adds to the list above: a bar at its end, on phones a floating button. */
export default function AddButton({ label, shortcut, onClick }: Props) {
  return (
    <>
      <button
        onClick={onClick}
        className="action hidden min-h-12 justify-start rounded-t-none border-t px-4 md:flex"
      >
        <Plus size={18} className="text-primary" />
        {label}
        {shortcut && <kbd className="ml-auto">{shortcut}</kbd>}
      </button>
      <button onClick={onClick} aria-label={label} className="fab">
        <Plus size={24} />
      </button>
    </>
  );
}

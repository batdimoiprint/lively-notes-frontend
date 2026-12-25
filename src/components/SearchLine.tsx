import type { ReactNode } from "react";
import { Search, X } from "lucide-react";

interface Props {
  label: string;
  placeholder: string;
  value: string;
  onChange: (value: string) => void;
  onEnter?: () => void;
  /** Takes the place of the clear button while the field is empty. */
  children?: ReactNode;
}

/** The search field on top of a list. The key `/` moves the cursor here. */
export default function SearchLine({
  label,
  placeholder,
  value,
  onChange,
  onEnter,
  children,
}: Props) {
  return (
    <div className="line pl-4">
      <Search size={17} className="muted" />
      <input
        data-search
        aria-label={label}
        className="min-h-10 min-w-0 flex-1 rounded-sm px-1"
        placeholder={placeholder}
        value={value}
        onChange={(event) => onChange(event.target.value)}
        onKeyDown={(event) => {
          if (event.key === "Enter") onEnter?.();
          if (event.key === "Escape") {
            onChange("");
            event.currentTarget.blur();
          }
        }}
      />
      {value ? (
        <button aria-label={`clear: ${label}`} className="action icon" onClick={() => onChange("")}>
          <X size={17} />
        </button>
      ) : (
        children
      )}
    </div>
  );
}

import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { COMMANDS } from "@/lib/commands";

const KEYS = [
  ["1 - 9", "change the view"],
  [": or ctrl+k", "command line"],
  ["/", "search in the view"],
  ["j k", "move in a list"],
  ["enter", "open or toggle"],
  ["esc", "leave the field, then go back"],
  ["alt+n", "quick note"],
  ["ctrl+s", "save the note now"],
  ["ctrl+enter", "save the quick note"],
  ["?", "this list"],
];

function List({ title, items }: { title: string; items: string[][] }) {
  return (
    <section>
      <h3 className="text-primary mb-1 font-semibold">{title}</h3>
      <dl>
        {items.map(([name, hint]) => (
          <div key={name} className="flex gap-3 border-t py-1.5">
            <dt className="w-[45%] shrink-0">{name}</dt>
            <dd className="muted">{hint}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

interface HelpProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export default function Help(props: HelpProps) {
  return (
    <Dialog {...props}>
      <DialogContent className="sheet max-w-4xl">
        <DialogTitle>help</DialogTitle>
        <div className="grid gap-x-8 gap-y-5 text-[13px] md:grid-cols-2">
          <List
            title="commands"
            items={COMMANDS.map(({ name, argument, hint }) => [
              argument ? `:${name} ${argument}` : `:${name}`,
              hint,
            ])}
          />
          <List title="keys" items={KEYS} />
        </div>
      </DialogContent>
    </Dialog>
  );
}

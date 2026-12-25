import { useRef, useState } from "react";
import { Check, CheckSquare, PanelRightClose, Pencil, Plus, Square, Trash2, X } from "lucide-react";
import { type Todo, useTodos, useCreateTodo, useDeleteTodo, useUpdateTodo } from "@/api/todos";
import Pane from "@/components/Pane";
import QueryStatus from "@/components/QueryStatus";
import Waiting from "@/components/Waiting";
import { useRowMotion } from "@/hooks/useRowMotion";
import { useUndoDelete } from "@/hooks/useUndoDelete";
import { reportError } from "@/lib/interface";

function TodoRow({ todo, remove }: { todo: Todo; remove: () => void }) {
  const update = useUpdateTodo();
  const [editing, setEditing] = useState(false);
  const [text, setText] = useState("");
  const { completed, sync, _id } = todo;

  function finish(save: boolean) {
    setEditing(false);
    if (save && text.trim() && text.trim() !== todo.text)
      update.mutate({ _id, text: text.trim() }, { onError: reportError });
  }
  const Box = completed ? CheckSquare : Square;
  return (
    <div
      className="row entry flex items-start gap-0.5 border-b py-1 pr-1"
      data-row={_id}
      data-version={JSON.stringify([todo.text, completed])}
    >
      {editing ? (
        <form
          className="flex flex-1 items-center pl-2"
          onBlur={(e) => {
            if (!e.currentTarget.contains(e.relatedTarget)) finish(true);
          }}
          onSubmit={(e) => {
            e.preventDefault();
            finish(true);
          }}
          onKeyDown={(e) => {
            if (e.key === "Escape") {
              e.stopPropagation();
              finish(false);
            }
          }}
        >
          <input
            autoFocus
            value={text}
            aria-label="edit todo"
            onFocus={(e) => e.currentTarget.select()}
            onChange={(e) => setText(e.target.value)}
            className="field flex-1"
          />
          <button
            className="action icon text-primary"
            aria-label="save todo"
            disabled={!text.trim()}
          >
            <Check size={16} />
          </button>
          <button
            className="action icon"
            type="button"
            aria-label="cancel"
            onClick={() => finish(false)}
          >
            <X size={16} />
          </button>
        </form>
      ) : (
        <>
          <div className="min-w-0 flex-1">
            <button
              role="checkbox"
              aria-checked={completed}
              className="flex min-h-9 w-full items-start gap-3 py-2 pr-2 pl-4 text-left [overflow-wrap:anywhere]"
              data-list-item
              disabled={!!sync || update.isPending}
              onClick={() =>
                update.mutate({ _id, completed: !completed }, { onError: reportError })
              }
            >
              <Box className={completed ? "text-primary mt-0.5" : "muted mt-0.5"} size={17} />
              <span className={completed ? "muted line-through" : ""}>{todo.text}</span>
            </button>
            {sync && (
              <div className="mb-1 pl-4">
                <Waiting id={_id} state={sync} />
              </div>
            )}
          </div>
          {!sync && (
            <>
              <button
                aria-label={`edit ${todo.text}`}
                className="action icon"
                onClick={() => {
                  setText(todo.text);
                  setEditing(true);
                }}
              >
                <Pencil size={15} />
              </button>
              <button
                aria-label={`delete ${todo.text}`}
                className="action icon hover:text-destructive"
                onClick={remove}
              >
                <Trash2 size={15} />
              </button>
            </>
          )}
        </>
      )}
    </div>
  );
}

export default function TodoList({ hide }: { hide?: () => void }) {
  const query = useTodos();
  const createTodo = useCreateTodo();
  const { hidden, remove } = useUndoDelete("todo deleted", useDeleteTodo().mutateAsync);
  const [text, setText] = useState("");
  const input = useRef<HTMLInputElement>(null);
  const todos = (query.data ?? [])
    .filter((t) => !hidden.has(t._id))
    .sort((a, b) => Number(a.completed) - Number(b.completed));
  const left = todos.filter((t) => !t.completed).length;
  const list = useRowMotion(todos);
  function add() {
    if (text.trim()) {
      createTodo(text.trim());
      setText("");
      list.current?.scrollTo?.(0, 0);
    }
    input.current?.focus();
  }
  return (
    <Pane
      title="todos"
      main={!hide}
      className={hide ? "w-[clamp(280px,21vw,364px)] flex-none" : ""}
    >
      <div className="mx-auto flex min-h-0 w-full max-w-3xl flex-1 flex-col">
        <form
          className="line min-h-12 gap-0 pl-3"
          onSubmit={(e) => {
            e.preventDefault();
            add();
          }}
        >
          <input
            ref={input}
            className="min-h-10 flex-1 rounded-sm px-1"
            value={text}
            onChange={(e) => setText(e.target.value)}
            placeholder="add a todo"
            aria-label="add a todo"
          />
          <button
            aria-label="add todo"
            className="action icon text-primary"
            disabled={!text.trim()}
          >
            <Plus size={19} />
          </button>
          {hide && (
            <button type="button" className="action icon" aria-label="hide todos" onClick={hide}>
              <PanelRightClose size={16} />
            </button>
          )}
        </form>
        <QueryStatus query={query} label="todos" />
        {query.data && (
          <div className="muted flex justify-between border-b px-4 py-2 text-xs" role="status">
            <span>{left} open</span>
            <span>{todos.length - left} done</span>
          </div>
        )}
        <div className="scroll relative pb-20 md:pb-0" ref={list}>
          {todos.map((todo) => (
            <TodoRow key={todo._id} todo={todo} remove={() => remove(todo._id)} />
          ))}
          {query.data && !todos.length && <div className="empty">add your first todo above</div>}
        </div>
        {!hide && (
          <button aria-label="new todo" className="fab" onClick={add}>
            <Plus size={24} />
          </button>
        )}
      </div>
    </Pane>
  );
}

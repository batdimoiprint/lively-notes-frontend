import { useEffect, useRef } from "react";
import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import {
  Bold,
  Code,
  Heading2,
  Italic,
  List,
  ListChecks,
  ListOrdered,
  Quote,
  Strikethrough,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { editorMarkdown, markdownEditorExtensions } from "@/lib/markdownEditorExtensions";

interface MarkdownEditorProps {
  value: string;
  onChange: (markdown: string) => void;
  placeholder?: string;
  className?: string;
  autoFocus?: boolean;
  disabled?: boolean;
  /** Accessible name for the editable region. */
  ariaLabel?: string;
  /** Called on Ctrl/Cmd+Enter instead of inserting a line break. */
  onSubmitShortcut?: () => void;
}

/**
 * Rich-text (WYSIWYG) editor whose value is markdown. Typing markdown
 * shortcuts (`# `, `- `, `**bold**`, `[ ] `) also works.
 */
export function MarkdownEditor({
  value,
  onChange,
  placeholder,
  className,
  autoFocus,
  disabled,
  ariaLabel,
  onSubmitShortcut,
}: MarkdownEditorProps) {
  const onChangeRef = useRef(onChange);
  const onSubmitRef = useRef(onSubmitShortcut);
  // Last markdown this editor emitted, so echoes of our own value aren't re-applied.
  const lastEmittedRef = useRef(value);

  useEffect(() => {
    onChangeRef.current = onChange;
    onSubmitRef.current = onSubmitShortcut;
  }, [onChange, onSubmitShortcut]);

  const editor = useEditor({
    extensions: markdownEditorExtensions(placeholder),
    content: value,
    contentType: "markdown",
    autofocus: autoFocus ? "end" : false,
    editable: !disabled,
    editorProps: {
      attributes: ariaLabel
        ? { "aria-label": ariaLabel, role: "textbox", "aria-multiline": "true" }
        : {},
      // Direct editor props run before extension keymaps, so this wins over
      // the hard-break extension's own Mod-Enter binding.
      handleKeyDown: (_view, event) => {
        if (!onSubmitRef.current || event.key !== "Enter" || !(event.ctrlKey || event.metaKey))
          return false;
        event.preventDefault();
        onSubmitRef.current();
        return true;
      },
    },
    // Fires only for real edits, not the initial load, so opening an old note
    // never triggers an autosave of a re-serialized body.
    onUpdate: ({ editor }) => {
      const markdown = editorMarkdown(editor);
      lastEmittedRef.current = markdown;
      onChangeRef.current(markdown);
    },
  });

  useEffect(() => {
    editor?.setEditable(!disabled, false);
  }, [editor, disabled]);

  // Sync external changes (e.g. switching to a different note).
  useEffect(() => {
    if (!editor || value === lastEmittedRef.current) return;
    lastEmittedRef.current = value;
    const position = editor.state.selection.from;
    editor.commands.setContent(value, { contentType: "markdown", emitUpdate: false });
    if (editor.isFocused)
      editor.commands.setTextSelection(Math.min(position, editor.state.doc.content.size - 1));
  }, [editor, value]);

  return (
    <div
      className={cn("flex min-h-0 min-w-0 flex-1 flex-col", className)}
      onClick={(e) => e.stopPropagation()}
    >
      {editor && <Toolbar editor={editor} />}
      <EditorContent editor={editor} className="markdown scroll px-4 pt-4 text-[15px] md:px-6" />
    </div>
  );
}

function Toolbar({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"),
      italic: editor.isActive("italic"),
      strike: editor.isActive("strike"),
      code: editor.isActive("code"),
      heading: editor.isActive("heading", { level: 2 }),
      bulletList: editor.isActive("bulletList"),
      orderedList: editor.isActive("orderedList"),
      taskList: editor.isActive("taskList"),
      blockquote: editor.isActive("blockquote"),
    }),
  });

  const buttons = [
    {
      icon: Bold,
      label: "Bold",
      active: state.bold,
      run: () => editor.chain().focus().toggleBold().run(),
    },
    {
      icon: Italic,
      label: "Italic",
      active: state.italic,
      run: () => editor.chain().focus().toggleItalic().run(),
    },
    {
      icon: Strikethrough,
      label: "Strikethrough",
      active: state.strike,
      run: () => editor.chain().focus().toggleStrike().run(),
    },
    {
      icon: Code,
      label: "Inline code",
      active: state.code,
      run: () => editor.chain().focus().toggleCode().run(),
    },
    {
      icon: Heading2,
      label: "Heading",
      active: state.heading,
      run: () => editor.chain().focus().toggleHeading({ level: 2 }).run(),
    },
    {
      icon: List,
      label: "Bullet list",
      active: state.bulletList,
      run: () => editor.chain().focus().toggleBulletList().run(),
    },
    {
      icon: ListOrdered,
      label: "Numbered list",
      active: state.orderedList,
      run: () => editor.chain().focus().toggleOrderedList().run(),
    },
    {
      icon: ListChecks,
      label: "Checklist",
      active: state.taskList,
      run: () => editor.chain().focus().toggleTaskList().run(),
    },
    {
      icon: Quote,
      label: "Quote",
      active: state.blockquote,
      run: () => editor.chain().focus().toggleBlockquote().run(),
    },
  ];

  return (
    <div
      aria-label="formatting"
      role="toolbar"
      className="muted flex shrink-0 [scrollbar-width:none] overflow-x-auto border-b px-1 md:px-3"
    >
      {buttons.map(({ icon: Icon, label, active, run }) => (
        <button
          key={label}
          type="button"
          title={label}
          aria-label={label}
          aria-pressed={active}
          // Keep the editor selection when clicking toolbar buttons.
          onMouseDown={(e) => e.preventDefault()}
          onClick={run}
          className={cn("action icon", active && "text-primary bg-accent")}
        >
          <Icon className="h-4 w-4" />
        </button>
      ))}
    </div>
  );
}

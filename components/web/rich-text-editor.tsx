"use client";

import { EditorContent, useEditor, useEditorState, type Editor } from "@tiptap/react";
import { BubbleMenu } from "@tiptap/react/menus";
import StarterKit from "@tiptap/starter-kit";
import Placeholder from "@tiptap/extension-placeholder";
import Image from "@tiptap/extension-image";
import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";
import Highlight from "@tiptap/extension-highlight";
import TextAlign from "@tiptap/extension-text-align";
import Typography from "@tiptap/extension-typography";
import { TaskItem, TaskList } from "@tiptap/extension-list";
import { Table, TableCell, TableHeader, TableRow } from "@tiptap/extension-table";
import { CharacterCount } from "@tiptap/extensions";
import { createLowlight, common } from "lowlight";
import {
  AlignCenterIcon, AlignLeftIcon, AlignRightIcon, BoldIcon, CheckSquareIcon, CodeIcon, HighlighterIcon,
  Heading2Icon, Heading3Icon, ImageIcon, ItalicIcon, LinkIcon, ListIcon, ListOrderedIcon, Loader2Icon,
  MaximizeIcon, MinimizeIcon, MinusIcon, PencilRulerIcon, QuoteIcon, Redo2Icon, ShapesIcon, SquareCodeIcon,
  StrikethroughIcon, TableIcon, TextCursorInputIcon, Trash2Icon, UnderlineIcon, Undo2Icon, Unlink2Icon, type LucideIcon,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { SlashCommand } from "@/components/editor/slash-command";
import { DiagramDialog, fetchDrawing } from "@/components/diagram";

/** Images remember whether they were drawn in Excalidraw, so they can be reopened for editing. */
const PostImage = Image.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      excalidraw: {
        default: null,
        parseHTML: (el: HTMLElement) => el.getAttribute("data-excalidraw"),
        renderHTML: (attrs: { excalidraw?: string | null }) => (attrs.excalidraw ? { "data-excalidraw": attrs.excalidraw } : {}),
      },
    };
  },
});

type DiagramState = { source: Blob | null; pos?: number };

const lowlight = createLowlight(common);
const LANGUAGES = ["plaintext", "javascript", "typescript", "python", "bash", "json", "html", "css", "sql", "go", "rust", "java", "cpp", "yaml", "markdown"];

export type EditorStats = { words: number; characters: number };

interface RichTextEditorProps {
  value: string;
  onChange: (html: string) => void;
  onBlur?: () => void;
  onStats?: (stats: EditorStats) => void;
  onReady?: (editor: Editor) => void;
  onUploadImage?: (file: File) => Promise<string>;
  placeholder?: string;
  invalid?: boolean;
}

export default function RichTextEditor({ value, onChange, onBlur, onStats, onReady, onUploadImage, placeholder, invalid }: RichTextEditorProps) {
  const fileInput = useRef<HTMLInputElement>(null);
  const [uploading, setUploading] = useState(0);
  const [focusMode, setFocusMode] = useState(false);
  const [diagram, setDiagram] = useState<DiagramState | null>(null);
  const editorRef = useRef<Editor | null>(null);
  const uploadRef = useRef(onUploadImage);
  useEffect(() => { uploadRef.current = onUploadImage; }, [onUploadImage]);

  const insertImages = async (editor: Editor, files: File[], pos?: number) => {
    const upload = uploadRef.current;
    if (!upload) return;
    for (const file of files) {
      if (!file.type.startsWith("image/")) { toast.error(`${file.name} isn't an image`); continue; }
      if (file.size > 5 * 1024 * 1024) { toast.error(`${file.name} is larger than 5 MB`); continue; }
      setUploading((n) => n + 1);
      try {
        const src = await upload(file);
        const chain = editor.chain().focus();
        (pos !== undefined ? chain.insertContentAt(pos, { type: "image", attrs: { src, alt: file.name.replace(/\.[^.]+$/, "") } }) : chain.setImage({ src, alt: file.name.replace(/\.[^.]+$/, "") })).run();
      } catch {
        toast.error(`Couldn't upload ${file.name}`);
      } finally {
        setUploading((n) => n - 1);
      }
    }
  };

  const openDiagram = () => setDiagram({ source: null });

  const editDiagram = async (editor: Editor) => {
    const { src } = editor.getAttributes("image") as { src?: string };
    const pos = editor.state.selection.from;
    if (!src) return;
    const source = await fetchDrawing(src);
    if (!source) return toast.error("Couldn't open this diagram");
    setDiagram({ source, pos });
  };

  const saveDiagram = async (file: File) => {
    const editor = editorRef.current;
    const upload = uploadRef.current;
    if (!editor || !upload || !diagram) return;
    if (file.size > 5 * 1024 * 1024) { toast.error("Diagram is larger than 5 MB. Try removing embedded images."); throw new Error("too large"); }
    const src = await upload(file);
    if (diagram.pos !== undefined) {
      editor.chain().focus().setNodeSelection(diagram.pos).updateAttributes("image", { src, excalidraw: "1" }).run();
      toast.success("Diagram updated");
    } else {
      editor.chain().focus().insertContent({ type: "image", attrs: { src, alt: "Diagram", excalidraw: "1" } }).run();
      toast.success("Diagram inserted. Click it to edit again.");
    }
  };

  const editor = useEditor({
    // Required with SSR (Next.js) to avoid hydration mismatches.
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        codeBlock: false,
        link: { openOnClick: false, autolink: true, defaultProtocol: "https", protocols: ["http", "https", "mailto"] },
      }),
      CodeBlockLowlight.configure({ lowlight, defaultLanguage: "plaintext" }),
      Placeholder.configure({
        placeholder: ({ node }) =>
          node.type.name === "heading" ? "Heading" : node.type.name === "codeBlock" ? "" : placeholder ?? "Tell your story… (type “/” for blocks)",
      }),
      PostImage.configure({ inline: false, allowBase64: false }),
      Highlight,
      TextAlign.configure({ types: ["heading", "paragraph"] }),
      Typography,
      TaskList,
      TaskItem.configure({ nested: true }),
      Table.configure({ resizable: false }),
      TableRow, TableHeader, TableCell,
      CharacterCount,
      SlashCommand.configure({ onImage: () => fileInput.current?.click(), onDiagram: () => openDiagram() }),
    ],
    content: value,
    editorProps: {
      attributes: {
        class: "prose prose-postly max-w-none min-h-[22rem] px-6 py-5 sm:px-10",
        "aria-label": "Post content",
        role: "textbox",
        "aria-multiline": "true",
      },
      handlePaste: (view, event) => {
        const files = Array.from(event.clipboardData?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (!files.length || !editorRef.current) return false;
        event.preventDefault();
        void insertImages(editorRef.current, files);
        return true;
      },
      handleDrop: (view, event, _slice, moved) => {
        const files = Array.from(event.dataTransfer?.files ?? []).filter((f) => f.type.startsWith("image/"));
        if (moved || !files.length || !editorRef.current) return false;
        event.preventDefault();
        const pos = view.posAtCoords({ left: event.clientX, top: event.clientY })?.pos;
        void insertImages(editorRef.current, files, pos);
        return true;
      },
    },
    onCreate: ({ editor }) => {
      onReady?.(editor);
      onStats?.({ words: editor.storage.characterCount.words(), characters: editor.storage.characterCount.characters() });
    },
    onUpdate: ({ editor }) => {
      onChange(editor.isEmpty ? "" : editor.getHTML());
      onStats?.({ words: editor.storage.characterCount.words(), characters: editor.storage.characterCount.characters() });
    },
    onBlur: () => onBlur?.(),
  });
  useEffect(() => { editorRef.current = editor; }, [editor]);

  // Keep the editor in sync when the form resets the value from outside.
  useEffect(() => {
    if (!editor) return;
    const current = editor.isEmpty ? "" : editor.getHTML();
    if (value !== current) editor.commands.setContent(value || "", { emitUpdate: false });
  }, [editor, value]);

  // Esc leaves focus mode.
  useEffect(() => {
    if (!focusMode) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setFocusMode(false);
    window.addEventListener("keydown", onKey);
    document.body.style.overflow = "hidden";
    return () => { window.removeEventListener("keydown", onKey); document.body.style.overflow = ""; };
  }, [focusMode]);

  return (
    <div
      aria-invalid={invalid}
      className={cn(
        "relative rounded-2xl border border-input bg-card shadow-xs transition-[color,box-shadow]",
        "focus-within:border-ring focus-within:ring-[3px] focus-within:ring-ring/40",
        invalid && "border-destructive ring-destructive/20",
        focusMode && "fixed inset-0 z-50 overflow-y-auto rounded-none border-0 bg-background"
      )}
    >
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        multiple
        hidden
        onChange={(e) => {
          if (editor && e.target.files) void insertImages(editor, Array.from(e.target.files));
          e.target.value = "";
        }}
      />
      {editor ? (
        <Toolbar editor={editor} onImage={() => fileInput.current?.click()} onDiagram={openDiagram} uploading={uploading > 0} focusMode={focusMode} toggleFocus={() => setFocusMode((f) => !f)} />
      ) : (
        <div className="h-12 rounded-t-2xl border-b bg-muted/40" />
      )}
      <div className={cn(focusMode && "mx-auto max-w-3xl py-10")}>
        <EditorContent editor={editor} />
      </div>
      {editor && <SelectionMenu editor={editor} />}
      {editor && <ImageMenu editor={editor} onEditDiagram={() => void editDiagram(editor)} />}
      {diagram && <DiagramDialog mode="diagram" source={diagram.source} onClose={() => setDiagram(null)} onSave={saveDiagram} />}
    </div>
  );
}

function SelectionMenu({ editor }: { editor: Editor }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"), italic: editor.isActive("italic"), underline: editor.isActive("underline"),
      strike: editor.isActive("strike"), code: editor.isActive("code"), highlight: editor.isActive("highlight"),
      link: editor.isActive("link"),
    }),
  });
  return (
    <BubbleMenu
      editor={editor}
      shouldShow={({ editor, state: s }) => !s.selection.empty && !editor.isActive("codeBlock") && !editor.isActive("image")}
      className="z-30 flex items-center gap-0.5 rounded-xl border bg-popover p-1 shadow-xl"
    >
      <ToolButton small icon={BoldIcon} label="Bold" shortcut="Ctrl B" active={state.bold} onClick={() => editor.chain().focus().toggleBold().run()} />
      <ToolButton small icon={ItalicIcon} label="Italic" shortcut="Ctrl I" active={state.italic} onClick={() => editor.chain().focus().toggleItalic().run()} />
      <ToolButton small icon={UnderlineIcon} label="Underline" shortcut="Ctrl U" active={state.underline} onClick={() => editor.chain().focus().toggleUnderline().run()} />
      <ToolButton small icon={StrikethroughIcon} label="Strikethrough" active={state.strike} onClick={() => editor.chain().focus().toggleStrike().run()} />
      <ToolButton small icon={HighlighterIcon} label="Highlight" active={state.highlight} onClick={() => editor.chain().focus().toggleHighlight().run()} />
      <ToolButton small icon={CodeIcon} label="Inline code" shortcut="Ctrl E" active={state.code} onClick={() => editor.chain().focus().toggleCode().run()} />
      <span aria-hidden className="mx-0.5 h-5 w-px bg-border" />
      {state.link ? (
        <ToolButton small icon={Unlink2Icon} label="Remove link" onClick={() => editor.chain().focus().extendMarkRange("link").unsetLink().run()} />
      ) : (
        <ToolButton small icon={LinkIcon} label="Add link" shortcut="Ctrl K" onClick={() => promptLink(editor)} />
      )}
    </BubbleMenu>
  );
}

/** Shown when an image is selected: edit the drawing (Excalidraw images), alt text, delete. */
function ImageMenu({ editor, onEditDiagram }: { editor: Editor; onEditDiagram: () => void }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({ drawn: !!editor.getAttributes("image").excalidraw }),
  });
  const editAlt = () => {
    const current = (editor.getAttributes("image").alt as string | undefined) ?? "";
    const alt = window.prompt("Describe this image for screen readers", current);
    if (alt !== null) editor.chain().focus().updateAttributes("image", { alt: alt.trim().slice(0, 200) }).run();
  };
  return (
    <BubbleMenu
      editor={editor}
      pluginKey="imageMenu"
      shouldShow={({ editor }) => editor.isActive("image")}
      className="z-30 flex items-center gap-0.5 rounded-xl border bg-popover p-1 shadow-xl"
    >
      {state.drawn && (
        <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={onEditDiagram}
          className="inline-flex h-7 items-center gap-1.5 rounded-md bg-primary px-2.5 text-xs font-medium text-primary-foreground hover:bg-primary/90">
          <PencilRulerIcon className="size-3.5" />Edit diagram
        </button>
      )}
      <ToolButton small icon={TextCursorInputIcon} label="Alt text" onClick={editAlt} />
      <ToolButton small icon={Trash2Icon} label="Remove image" onClick={() => editor.chain().focus().deleteSelection().run()} />
    </BubbleMenu>
  );
}

function promptLink(editor: Editor) {
  const previous = editor.getAttributes("link").href as string | undefined;
  const url = window.prompt("Link URL", previous ?? "https://");
  if (url === null) return;
  const trimmed = url.trim();
  if (!trimmed) {
    editor.chain().focus().extendMarkRange("link").unsetLink().run();
    return;
  }
  if (!/^(https?:\/\/|mailto:)/i.test(trimmed) && !/^[\w.-]+\.[a-z]{2,}/i.test(trimmed)) {
    toast.error("Links must start with http://, https:// or mailto:");
    return;
  }
  editor.chain().focus().extendMarkRange("link").setLink({ href: trimmed }).run();
}

function Toolbar({ editor, onImage, onDiagram, uploading, focusMode, toggleFocus }: { editor: Editor; onImage: () => void; onDiagram: () => void; uploading: boolean; focusMode: boolean; toggleFocus: () => void }) {
  const state = useEditorState({
    editor,
    selector: ({ editor }) => ({
      bold: editor.isActive("bold"), italic: editor.isActive("italic"), underline: editor.isActive("underline"),
      strike: editor.isActive("strike"), code: editor.isActive("code"), highlight: editor.isActive("highlight"),
      h2: editor.isActive("heading", { level: 2 }), h3: editor.isActive("heading", { level: 3 }),
      bullet: editor.isActive("bulletList"), ordered: editor.isActive("orderedList"), task: editor.isActive("taskList"),
      quote: editor.isActive("blockquote"), codeBlock: editor.isActive("codeBlock"), link: editor.isActive("link"),
      table: editor.isActive("table"),
      language: (editor.getAttributes("codeBlock").language as string | undefined) ?? "plaintext",
      align: editor.isActive({ textAlign: "center" }) ? "center" : editor.isActive({ textAlign: "right" }) ? "right" : "left",
      canUndo: editor.can().undo(), canRedo: editor.can().redo(),
    }),
  });
  const c = () => editor.chain().focus();

  return (
    <div role="toolbar" aria-label="Formatting" className={cn("sticky top-16 z-20 flex flex-wrap items-center gap-0.5 rounded-t-2xl border-b bg-card/95 px-2 py-1.5 backdrop-blur", focusMode && "top-0 rounded-none")}>
      <ToolButton icon={BoldIcon} label="Bold" shortcut="Ctrl B" active={state.bold} onClick={() => c().toggleBold().run()} />
      <ToolButton icon={ItalicIcon} label="Italic" shortcut="Ctrl I" active={state.italic} onClick={() => c().toggleItalic().run()} />
      <ToolButton icon={UnderlineIcon} label="Underline" shortcut="Ctrl U" active={state.underline} onClick={() => c().toggleUnderline().run()} />
      <ToolButton icon={StrikethroughIcon} label="Strikethrough" shortcut="Ctrl Shift S" active={state.strike} onClick={() => c().toggleStrike().run()} />
      <ToolButton icon={HighlighterIcon} label="Highlight" shortcut="Ctrl Shift H" active={state.highlight} onClick={() => c().toggleHighlight().run()} />
      <ToolButton icon={CodeIcon} label="Inline code" shortcut="Ctrl E" active={state.code} onClick={() => c().toggleCode().run()} />
      <Divider />
      <ToolButton icon={Heading2Icon} label="Heading" shortcut="Ctrl Alt 2" active={state.h2} onClick={() => c().toggleHeading({ level: 2 }).run()} />
      <ToolButton icon={Heading3Icon} label="Subheading" shortcut="Ctrl Alt 3" active={state.h3} onClick={() => c().toggleHeading({ level: 3 }).run()} />
      <Divider />
      <ToolButton icon={ListIcon} label="Bullet list" shortcut="Ctrl Shift 8" active={state.bullet} onClick={() => c().toggleBulletList().run()} />
      <ToolButton icon={ListOrderedIcon} label="Numbered list" shortcut="Ctrl Shift 7" active={state.ordered} onClick={() => c().toggleOrderedList().run()} />
      <ToolButton icon={CheckSquareIcon} label="Checklist" shortcut="Ctrl Shift 9" active={state.task} onClick={() => c().toggleTaskList().run()} />
      <ToolButton icon={QuoteIcon} label="Quote" shortcut="Ctrl Shift B" active={state.quote} onClick={() => c().toggleBlockquote().run()} />
      <ToolButton icon={SquareCodeIcon} label="Code block" shortcut="Ctrl Alt C" active={state.codeBlock} onClick={() => c().toggleCodeBlock().run()} />
      {state.codeBlock && (
        <select
          aria-label="Code language"
          value={state.language}
          onChange={(e) => c().updateAttributes("codeBlock", { language: e.target.value }).run()}
          className="h-8 rounded-md border bg-background px-1.5 text-xs"
        >
          {LANGUAGES.map((l) => <option key={l} value={l}>{l}</option>)}
        </select>
      )}
      <Divider />
      <ToolButton icon={AlignLeftIcon} label="Align left" active={state.align === "left"} onClick={() => c().setTextAlign("left").run()} />
      <ToolButton icon={AlignCenterIcon} label="Align center" active={state.align === "center"} onClick={() => c().setTextAlign("center").run()} />
      <ToolButton icon={AlignRightIcon} label="Align right" active={state.align === "right"} onClick={() => c().setTextAlign("right").run()} />
      <Divider />
      <ToolButton icon={uploading ? Loader2Icon : ImageIcon} spin={uploading} label="Insert image (or paste / drop)" onClick={onImage} />
      <ToolButton icon={ShapesIcon} label="Draw a diagram (Excalidraw)" onClick={onDiagram} />
      <ToolButton icon={TableIcon} label={state.table ? "Delete table" : "Insert table"} active={state.table} onClick={() => state.table ? c().deleteTable().run() : c().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()} />
      <ToolButton icon={MinusIcon} label="Divider" onClick={() => c().setHorizontalRule().run()} />
      <ToolButton icon={LinkIcon} label="Link" shortcut="Ctrl K" active={state.link} onClick={() => promptLink(editor)} />
      <Divider />
      <ToolButton icon={Undo2Icon} label="Undo" shortcut="Ctrl Z" disabled={!state.canUndo} onClick={() => c().undo().run()} />
      <ToolButton icon={Redo2Icon} label="Redo" shortcut="Ctrl Shift Z" disabled={!state.canRedo} onClick={() => c().redo().run()} />
      <div className="ml-auto">
        <ToolButton icon={focusMode ? MinimizeIcon : MaximizeIcon} label={focusMode ? "Exit focus mode (Esc)" : "Focus mode"} active={focusMode} onClick={toggleFocus} />
      </div>
    </div>
  );
}

function ToolButton({ icon: Icon, label, shortcut, active, disabled, onClick, small, spin }: {
  icon: LucideIcon; label: string; shortcut?: string; active?: boolean; disabled?: boolean; onClick: () => void; small?: boolean; spin?: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <button
          type="button"
          aria-label={label}
          aria-pressed={active ?? undefined}
          disabled={disabled}
          // Keep the editor selection when clicking toolbar buttons.
          onMouseDown={(e) => e.preventDefault()}
          onClick={onClick}
          className={cn(
            "inline-flex items-center justify-center rounded-md text-muted-foreground transition-all active:scale-90",
            small ? "size-7" : "size-8",
            "hover:bg-accent hover:text-accent-foreground disabled:pointer-events-none disabled:opacity-40",
            active && "bg-primary/15 text-primary hover:bg-primary/20 hover:text-primary"
          )}
        >
          <Icon className={cn("size-4", spin && "animate-spin")} />
        </button>
      </TooltipTrigger>
      <TooltipContent side="bottom" className="flex items-center gap-2">
        {label}{shortcut && <kbd className="rounded bg-background/20 px-1 font-mono text-[10px]">{shortcut}</kbd>}
      </TooltipContent>
    </Tooltip>
  );
}

function Divider() {
  return <span aria-hidden className="mx-1 h-5 w-px bg-border" />;
}

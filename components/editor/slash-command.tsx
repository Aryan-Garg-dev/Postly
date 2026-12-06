"use client";

import { Extension, ReactRenderer, type Editor, type Range } from "@tiptap/react";
import Suggestion, { type SuggestionProps, type SuggestionKeyDownProps } from "@tiptap/suggestion";
import { PluginKey } from "@tiptap/pm/state";
import {
  CheckSquareIcon, Heading2Icon, Heading3Icon, ImageIcon, ListIcon, ListOrderedIcon, MinusIcon,
  QuoteIcon, ShapesIcon, SquareCodeIcon, TableIcon, TextIcon, type LucideIcon,
} from "lucide-react";
import { forwardRef, useEffect, useImperativeHandle, useState } from "react";
import { cn } from "@/lib/utils";

export type SlashItem = {
  title: string;
  description: string;
  icon: LucideIcon;
  keywords: string[];
  run: (editor: Editor, range: Range) => void;
};

export const slashItems = (onImage: () => void, onDiagram: () => void): SlashItem[] => [
  { title: "Text", description: "Plain paragraph", icon: TextIcon, keywords: ["paragraph", "p"], run: (e, r) => e.chain().focus().deleteRange(r).setParagraph().run() },
  { title: "Heading", description: "Large section heading", icon: Heading2Icon, keywords: ["h2", "title"], run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 2 }).run() },
  { title: "Subheading", description: "Medium heading", icon: Heading3Icon, keywords: ["h3"], run: (e, r) => e.chain().focus().deleteRange(r).setHeading({ level: 3 }).run() },
  { title: "Bullet list", description: "Unordered list", icon: ListIcon, keywords: ["ul", "unordered"], run: (e, r) => e.chain().focus().deleteRange(r).toggleBulletList().run() },
  { title: "Numbered list", description: "Ordered list", icon: ListOrderedIcon, keywords: ["ol", "ordered"], run: (e, r) => e.chain().focus().deleteRange(r).toggleOrderedList().run() },
  { title: "Checklist", description: "Task list with checkboxes", icon: CheckSquareIcon, keywords: ["todo", "task"], run: (e, r) => e.chain().focus().deleteRange(r).toggleTaskList().run() },
  { title: "Quote", description: "Highlighted quotation", icon: QuoteIcon, keywords: ["blockquote"], run: (e, r) => e.chain().focus().deleteRange(r).toggleBlockquote().run() },
  { title: "Code block", description: "Syntax-highlighted code", icon: SquareCodeIcon, keywords: ["pre", "snippet"], run: (e, r) => e.chain().focus().deleteRange(r).toggleCodeBlock().run() },
  { title: "Image", description: "Upload an image", icon: ImageIcon, keywords: ["picture", "photo"], run: (e, r) => { e.chain().focus().deleteRange(r).run(); onImage(); } },
  { title: "Diagram", description: "Draw with Excalidraw", icon: ShapesIcon, keywords: ["excalidraw", "draw", "sketch", "system", "flowchart", "whiteboard"], run: (e, r) => { e.chain().focus().deleteRange(r).run(); onDiagram(); } },
  { title: "Table", description: "3×3 table", icon: TableIcon, keywords: ["grid"], run: (e, r) => e.chain().focus().deleteRange(r).insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run() },
  { title: "Divider", description: "Horizontal rule", icon: MinusIcon, keywords: ["hr", "line", "separator"], run: (e, r) => e.chain().focus().deleteRange(r).setHorizontalRule().run() },
];

type MenuRef = { onKeyDown: (p: SuggestionKeyDownProps) => boolean };

const SlashMenu = forwardRef<MenuRef, SuggestionProps<SlashItem, SlashItem>>(function SlashMenu({ items, command }, ref) {
  const [selected, setSelected] = useState(0);
  // Reset highlight when the filtered list changes (state derived from props).
  const [prevItems, setPrevItems] = useState(items);
  if (prevItems !== items) {
    setPrevItems(items);
    setSelected(0);
  }

  useImperativeHandle(ref, () => ({
    onKeyDown: ({ event }) => {
      if (!items.length) return false;
      if (event.key === "ArrowDown") { setSelected((s) => (s + 1) % items.length); return true; }
      if (event.key === "ArrowUp") { setSelected((s) => (s - 1 + items.length) % items.length); return true; }
      if (event.key === "Enter" || event.key === "Tab") { command(items[selected]); return true; }
      return false;
    },
  }));

  useEffect(() => {
    document.querySelector(`[data-slash-index="${selected}"]`)?.scrollIntoView({ block: "nearest" });
  }, [selected]);

  if (!items.length) {
    return <div className="w-64 rounded-xl border bg-popover p-3 text-sm text-muted-foreground shadow-lg">No matching blocks</div>;
  }
  return (
    <div role="listbox" aria-label="Insert block" className="max-h-80 w-72 overflow-y-auto rounded-xl border bg-popover p-1.5 shadow-xl animate-in fade-in zoom-in-95">
      <p className="px-2 pb-1 pt-1.5 text-[11px] font-medium uppercase tracking-wider text-muted-foreground">Blocks</p>
      {items.map((item, i) => (
        <button
          key={item.title}
          type="button"
          role="option"
          aria-selected={i === selected}
          data-slash-index={i}
          onMouseEnter={() => setSelected(i)}
          onMouseDown={(e) => { e.preventDefault(); command(item); }}
          className={cn("flex w-full items-center gap-3 rounded-lg px-2 py-1.5 text-left", i === selected && "bg-accent")}
        >
          <span className="flex size-9 shrink-0 items-center justify-center rounded-md border bg-background"><item.icon className="size-4" /></span>
          <span className="min-w-0">
            <span className="block text-sm font-medium">{item.title}</span>
            <span className="block truncate text-xs text-muted-foreground">{item.description}</span>
          </span>
        </button>
      ))}
    </div>
  );
});

/** "/" command menu (Notion-style block picker). */
export const SlashCommand = Extension.create<{ onImage: () => void; onDiagram: () => void }>({
  name: "slashCommand",
  addOptions() {
    return { onImage: () => {}, onDiagram: () => {} };
  },
  addProseMirrorPlugins() {
    const all = slashItems(this.options.onImage, this.options.onDiagram);
    return [
      Suggestion<SlashItem, SlashItem>({
        editor: this.editor,
        pluginKey: new PluginKey("slashCommand"),
        char: "/",
        startOfLine: false,
        allow: ({ state, range }) => {
          // Not inside code blocks.
          const $from = state.doc.resolve(range.from);
          return $from.parent.type.name !== "codeBlock";
        },
        items: ({ query }) => {
          const q = query.toLowerCase();
          return all.filter((i) => i.title.toLowerCase().includes(q) || i.keywords.some((k) => k.startsWith(q))).slice(0, 12);
        },
        command: ({ editor, range, props }) => props.run(editor, range),
        render: () => {
          let renderer: ReactRenderer<MenuRef, SuggestionProps<SlashItem, SlashItem>> | null = null;
          let unmount: (() => void) | undefined;
          return {
            onStart: (props) => {
              renderer = new ReactRenderer(SlashMenu, { props, editor: props.editor });
              const el = renderer.element as HTMLElement;
              el.style.position = "absolute";
              el.style.zIndex = "60";
              unmount = props.mount(el);
            },
            onUpdate: (props) => renderer?.updateProps(props),
            onKeyDown: (props) => {
              if (props.event.key === "Escape") { unmount?.(); unmount = undefined; return true; }
              return renderer?.ref?.onKeyDown(props) ?? false;
            },
            onExit: () => {
              unmount?.();
              renderer?.destroy();
              renderer = null;
            },
          };
        },
      }),
    ];
  },
});

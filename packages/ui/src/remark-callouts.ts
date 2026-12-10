// Callouts in plain Markdown posts, so a post needn't be MDX just for a note. GitHub's alert syntax:
//
//   > [!NOTE]
//   > Text of the note.
//
// `[!NOTE]`, `[!TIP]` and `[!WARNING]` become the same markup as components/Callout.astro. Keep the two in
// step. The class names are written out in full here, and this folder is a Tailwind @source.

const types = {
  NOTE: { type: 'note', label: 'Note', border: 'border-post', text: 'text-post' },
  WARNING: { type: 'warning', label: 'Warning', border: 'border-photo', text: 'text-photo' },
  TIP: { type: 'tip', label: 'Tip', border: 'border-til', text: 'text-til' },
} as const;

interface Node {
  type: string;
  value?: string;
  children?: Node[];
  data?: { hName?: string; hProperties?: Record<string, unknown> };
}

const marker = /^\[!(NOTE|WARNING|TIP)\][ \t]*\n?/i;

function transform(node: Node): void {
  for (const child of node.children ?? []) transform(child);
  if (node.type !== 'blockquote') return;

  const paragraph = node.children?.[0];
  const first = paragraph?.type === 'paragraph' ? paragraph.children?.[0] : undefined;
  const match = first?.type === 'text' ? marker.exec(first.value ?? '') : null;
  if (!paragraph || !first || !match) return;

  const { type, label, border, text } = types[match[1].toUpperCase() as keyof typeof types];
  first.value = (first.value ?? '').slice(match[0].length);
  if (!first.value) paragraph.children!.shift();
  if (!paragraph.children!.length) node.children!.shift();

  node.data = {
    hName: 'div',
    hProperties: {
      role: 'note',
      'data-callout': type,
      'aria-label': label,
      class: `my-6 rounded-r-lg border-l-4 bg-surface px-4 py-3 text-text ${border}`,
    },
  };
  node.children!.unshift({
    type: 'paragraph',
    data: {
      hName: 'p',
      hProperties: { class: `mt-0 mb-1 font-mono text-[11px] uppercase tracking-wider ${text}` },
    },
    children: [{ type: 'text', value: label }],
  });
  // Same wrapper as the component's slot, so the first/last margins and code colour match.
  const body = node.children!.splice(1);
  node.children!.push({
    type: 'callout-body',
    data: {
      hName: 'div',
      hProperties: { class: '[&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_code]:text-head' },
    },
    children: body,
  });
}

export function remarkCallouts() {
  return (tree: Node) => transform(tree);
}

// Figures in plain Markdown: an image alone in its paragraph, with a title, becomes a captioned figure.
//
//   ![Alt text](./shot.png "Figure 1 — Caption")
//   ![Alt text|wide](./shot.png "Spreads past the reading column")
//
// Same classes as components/Figure.astro. Astro still optimises the image itself.

interface ImageNode extends Node {
  alt?: string;
  title?: string | null;
}

const figureClass = 'my-8';
const imageClass = 'h-auto w-full rounded-lg border border-line';

function figures(node: Node): void {
  for (const child of node.children ?? []) figures(child);
  if (node.type !== 'paragraph' || node.children?.length !== 1) return;

  const image = node.children[0] as ImageNode;
  if (image.type !== 'image') return;

  const wide = /\|wide$/i.test(image.alt ?? '');
  if (wide) image.alt = (image.alt ?? '').replace(/\s*\|wide$/i, '');
  const caption = image.title;
  // A bare image keeps its paragraph, unless it is marked wide.
  if (!caption && !wide) return;
  image.title = null;
  image.data = { hProperties: { class: imageClass } };

  node.data = { hName: 'figure', hProperties: { class: wide ? `${figureClass} breakout` : figureClass } };
  if (caption) {
    node.children.push({
      type: 'figcaption',
      data: { hName: 'figcaption', hProperties: { class: 'mt-2 text-sm text-muted' } },
      children: [{ type: 'text', value: caption }],
    });
  }
}

export function remarkFigures() {
  return (tree: Node) => figures(tree);
}

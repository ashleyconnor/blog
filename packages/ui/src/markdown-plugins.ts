// Callouts and figures in plain Markdown posts, so a post needn't be MDX for them. These are
// Sätteri mdast plugins (Astro 7's Markdown processor), not remark plugins: see `markdown.processor`
// in apps/blog/astro.config.ts. The class names are written out in full because this folder is a
// Tailwind @source.
//
// Callouts use GitHub's alert syntax:
//
//   > [!NOTE]
//   > Text of the note.
//
// `[!NOTE]`, `[!TIP]` and `[!WARNING]` become the same markup as components/Callout.astro.
//
// Figures: an image alone in its paragraph, with a title, becomes a captioned figure:
//
//   ![Alt text](./shot.png "Figure 1 — Caption")
//   ![Alt text|wide](./shot.png "Spreads past the reading column")
//
// Same classes as components/Figure.astro. Astro still optimises the image itself. Keep both in
// step with their components.
import { defineMdastPlugin } from 'satteri';

const types = {
  NOTE: { type: 'note', label: 'Note', border: 'border-post', text: 'text-post' },
  WARNING: { type: 'warning', label: 'Warning', border: 'border-photo', text: 'text-photo' },
  TIP: { type: 'tip', label: 'Tip', border: 'border-til', text: 'text-til' },
} as const;

const marker = /^\[!(NOTE|WARNING|TIP)\][ \t]*\n?/i;

export const callouts = defineMdastPlugin({
  name: 'callouts',
  blockquote(node, ctx) {
    const [paragraph, ...rest] = node.children;
    if (paragraph?.type !== 'paragraph') return;
    const [first, ...inline] = paragraph.children;
    const match = first?.type === 'text' ? marker.exec(first.value) : null;
    if (!match || first?.type !== 'text') return;

    const { type, label, border, text } = types[match[1].toUpperCase() as keyof typeof types];
    const remainder = first.value.slice(match[0].length);
    const lead = [...(remainder ? [{ type: 'text' as const, value: remainder }] : []), ...inline];
    const body = [...(lead.length ? [{ type: 'paragraph' as const, children: lead }] : []), ...rest];

    ctx.replaceNode(node, {
      type: 'callout',
      data: {
        hName: 'div',
        hProperties: {
          role: 'note',
          'data-callout': type,
          'aria-label': label,
          class: `my-6 rounded-r-lg border-l-4 bg-surface px-4 py-3 text-text ${border}`,
        },
      },
      children: [
        {
          type: 'callout-label',
          data: {
            hName: 'p',
            hProperties: { class: `mt-0 mb-1 font-mono text-[11px] uppercase tracking-wider ${text}` },
          },
          children: [{ type: 'text', value: label }],
        },
        {
          type: 'callout-body',
          data: {
            hName: 'div',
            hProperties: { class: '[&>:first-child]:mt-0 [&>:last-child]:mb-0 [&_code]:text-head' },
          },
          children: body,
        },
      ],
    });
  },
});

export const figures = defineMdastPlugin({
  name: 'figures',
  paragraph(node, ctx) {
    if (node.children.length !== 1) return;
    const [image] = node.children;
    if (image.type !== 'image') return;

    const wide = /\s*\|wide$/i.test(image.alt ?? '');
    const caption = image.title;
    // A bare image keeps its paragraph, unless it is marked wide.
    if (!caption && !wide) return;

    ctx.replaceNode(node, {
      type: 'figure',
      data: { hName: 'figure', hProperties: { class: wide ? 'my-8 breakout' : 'my-8' } },
      children: [
        {
          type: 'image',
          url: image.url,
          alt: (image.alt ?? '').replace(/\s*\|wide$/i, ''),
          data: { hProperties: { class: 'h-auto w-full rounded-lg border border-line' } },
        },
        ...(caption
          ? [
              {
                type: 'figcaption',
                data: { hName: 'figcaption', hProperties: { class: 'mt-2 text-sm text-muted' } },
                children: [{ type: 'text' as const, value: caption }],
              },
            ]
          : []),
      ],
    });
  },
});

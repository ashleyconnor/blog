import { describe, expect, it } from 'vitest';
import { remarkCallouts, remarkFigures } from '../packages/ui/src/remark-callouts.ts';

const text = (value: string) => ({ type: 'text', value });
const paragraph = (...children: object[]) => ({ type: 'paragraph', children });
const tree = (...children: object[]): any => ({ type: 'root', children });

describe('remarkCallouts', () => {
  it('turns a [!NOTE] blockquote into a callout', () => {
    const root = tree({ type: 'blockquote', children: [paragraph(text('[!NOTE]\nHello'))] });
    remarkCallouts()(root);
    const quote = root.children[0];
    expect(quote.data.hName).toBe('div');
    expect(quote.data.hProperties['data-callout']).toBe('note');
    expect(quote.children[0].children[0].value).toBe('Note');
    expect(quote.children[1].children[0].children[0].value).toBe('Hello');
  });

  it('handles tip and warning, and drops an emptied first paragraph', () => {
    const root = tree({ type: 'blockquote', children: [paragraph(text('[!warning]')), paragraph(text('Careful'))] });
    remarkCallouts()(root);
    const quote = root.children[0];
    expect(quote.data.hProperties['data-callout']).toBe('warning');
    expect(quote.children[1].children).toHaveLength(1);
  });

  it('leaves an ordinary blockquote alone', () => {
    const root = tree({ type: 'blockquote', children: [paragraph(text('plain'))] });
    remarkCallouts()(root);
    expect(root.children[0].data).toBeUndefined();
  });
});

describe('remarkFigures', () => {
  const image = (alt: string, title?: string) => ({ type: 'image', url: './a.png', alt, title });

  it('wraps a titled image in a figure with a caption', () => {
    const root = tree(paragraph(image('Alt', 'Figure 1')));
    remarkFigures()(root);
    const figure = root.children[0];
    expect(figure.data.hName).toBe('figure');
    expect(figure.children[0].title).toBeNull();
    expect(figure.children[1].data.hName).toBe('figcaption');
    expect(figure.children[1].children[0].value).toBe('Figure 1');
  });

  it('marks |wide as a breakout and strips it from the alt text', () => {
    const root = tree(paragraph(image('Alt|wide', 'Cap')));
    remarkFigures()(root);
    expect(root.children[0].data.hProperties.class).toContain('breakout');
    expect(root.children[0].children[0].alt).toBe('Alt');
  });

  it('leaves untitled images and inline images alone', () => {
    const bare = tree(paragraph(image('Alt')));
    const inline = tree(paragraph(text('see '), image('Alt', 'Cap')));
    remarkFigures()(bare);
    remarkFigures()(inline);
    expect(bare.children[0].data).toBeUndefined();
    expect(inline.children[0].data).toBeUndefined();
  });
});

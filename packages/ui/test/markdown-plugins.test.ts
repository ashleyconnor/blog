import { markdownToHtml } from 'satteri';
import { describe, expect, it } from 'vitest';
import { callouts, figures } from '../src/markdown-plugins.ts';

const render = async (md: string) => (await markdownToHtml(md, { mdastPlugins: [callouts, figures] })).html;

describe('callouts', () => {
  it('turns a [!NOTE] blockquote into a callout', async () => {
    const html = await render('> [!NOTE]\n> Hello `x`');
    expect(html).toContain('data-callout="note"');
    expect(html).toContain('aria-label="Note"');
    expect(html).toContain('>Note</p>');
    expect(html).toContain('<p>Hello <code>x</code></p>');
    expect(html).not.toContain('[!NOTE]');
    expect(html).not.toContain('<blockquote');
  });

  it('handles tip and warning, case-insensitively, with several paragraphs', async () => {
    const html = await render('> [!warning]\n> Careful\n>\n> Really');
    expect(html).toContain('data-callout="warning"');
    expect(html).toContain('border-photo');
    expect(html).toContain('<p>Careful</p>');
    expect(html).toContain('<p>Really</p>');
    expect(await render('> [!TIP]\n> Hi')).toContain('data-callout="tip"');
  });

  it('leaves an ordinary blockquote alone', async () => {
    const html = await render('> plain');
    expect(html).toContain('<blockquote>');
    expect(html).not.toContain('data-callout');
  });
});

describe('figures', () => {
  it('wraps a titled image in a figure with a caption', async () => {
    const html = await render('![Alt](./a.png "Figure 1")');
    expect(html).toContain('<figure class="my-8">');
    expect(html).toContain('alt="Alt"');
    expect(html).toContain('<figcaption class="mt-2 text-sm text-muted">Figure 1</figcaption>');
    expect(html).not.toContain('title=');
  });

  it('marks |wide as a breakout and strips it from the alt text', async () => {
    const html = await render('![Alt|wide](./a.png "Cap")');
    expect(html).toContain('class="my-8 breakout"');
    expect(html).toContain('alt="Alt"');
  });

  it('leaves untitled images and inline images alone', async () => {
    expect(await render('![Alt](./a.png)')).not.toContain('<figure');
    expect(await render('see ![Alt](./a.png "Cap")')).not.toContain('<figure');
  });
});

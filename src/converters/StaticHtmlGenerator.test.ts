// @vitest-environment node

import { describe, expect, it } from 'vitest';
import { StaticHtmlGenerator } from './StaticHtmlGenerator';

describe('StaticHtmlGenerator', () => {
  it('should generate HTML from basic asciidoc', async () => {
    const asciidoc = '== Hello World\n\nThis is a paragraph.';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('<h2 id="_hello_world">Hello World</h2>');
    expect(html).toContain('<p>This is a paragraph.</p>');
  });

  it('should render inline marks', async () => {
    const asciidoc = '*Bold*, _Italic_, [line-through]#Strike#';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('<strong>Bold</strong>');
    expect(html).toContain('<em>Italic</em>');
    expect(html).toContain('<span class="line-through">Strike</span>');
  });

  it('should render lists', async () => {
    const asciidoc = '* Item 1\n* Item 2\n\n. Number 1\n. Number 2';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('<ul>');
    expect(html).toContain('<li>');
    expect(html).toContain('<ol class="arabic">');
    expect(html).toContain('Number 2');
  });

  it('should render blockquote', async () => {
    const asciidoc = '____\nThis is a quote\n____';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('<blockquote>');
    expect(html).toContain('<p>This is a quote</p>');
  });

  it('should render links', async () => {
    const asciidoc = 'link:https://example.com[Example]';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('href="https://example.com"');
    expect(html).toContain('>Example</a>');
  });

  it('should render images', async () => {
    const asciidoc = 'image::https://example.com/image.png[Alt Text]';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('src="https://example.com/image.png"');
    expect(html).toContain('alt="Alt Text"');
  });

  it('should render code blocks', async () => {
    const asciidoc = '[source,typescript]\n----\nconst x = 1;\n----';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('<pre');
    expect(html).toContain('class="highlight"');
    expect(html).toContain('const x = 1;');
  });

  it('should render table', async () => {
    const asciidoc = '|===\n| Header 1 | Header 2\n| Cell 1 | Cell 2\n|===';
    const html = await StaticHtmlGenerator.generateStaticHtml(asciidoc);

    expect(html).toContain('<table');
    expect(html).toContain('Header 1');
    expect(html).toContain('Cell 1');
    expect(html).toContain('<tbody>');
  });
});

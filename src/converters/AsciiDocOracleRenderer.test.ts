// @vitest-environment node

import { describe, expect, it } from 'vitest';

import { renderAsciiDocToHtml } from '../test-utils/asciidoctorOracle';
import { normalizeHtmlFragment } from '../test-utils/htmlNormalize';
import JsonToAsciiDocConverter from './JsonToAsciiDocConverter';

describe('AsciiDoc oracle renderer', () => {
  it('renders heading and paragraph via Asciidoctor', () => {
    const json = {
      type: 'doc',
      content: [
        {
          type: 'heading',
          attrs: { level: 1 },
          content: [{ type: 'text', text: 'Title' }],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'Body text' }],
        },
      ],
    };

    const asciidoc = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    const html = normalizeHtmlFragment(renderAsciiDocToHtml(asciidoc));

    expect(html).toContain('<h2 id="_title">Title</h2>');
    expect(html).toContain('<p>Body text</p>');
  });

  it('renders basic list and code block via Asciidoctor', () => {
    const json = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'One' }] }],
            },
            {
              type: 'listItem',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Two' }] }],
            },
          ],
        },
        {
          type: 'codeBlock',
          attrs: { language: 'ts' },
          content: [{ type: 'text', text: 'const value = 1' }],
        },
      ],
    };

    const asciidoc = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    const html = normalizeHtmlFragment(renderAsciiDocToHtml(asciidoc));

    expect(html).toContain('<ul>');
    expect(html).toContain('<li> <p>One</p> </li>');
    expect(html).toContain('<code class="language-ts"');
  });
});

import type { JSONContent } from '@tiptap/react';
import { describe, expect, it } from 'vitest';

import { JsonToAsciiDocConverter } from './JsonToAsciiDocConverter';

describe('JsonToAsciiDocConverter', () => {
  it('returns empty string for invalid input', () => {
    expect(JsonToAsciiDocConverter.convertToAsciiDoc({} as JSONContent)).toBe('');
  });

  it('converts heading and paragraph', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        { type: 'heading', attrs: { level: 1 }, content: [{ type: 'text', text: 'Title' }] },
        { type: 'paragraph', content: [{ type: 'text', text: 'Body' }] },
      ],
    };
    expect(JsonToAsciiDocConverter.convertToAsciiDoc(json)).toBe('== Title\n\nBody');
  });

  it('converts inline marks', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            { type: 'text', text: 'B', marks: [{ type: 'bold' }] },
            { type: 'text', text: ' ' },
            { type: 'text', text: 'I', marks: [{ type: 'italic' }] },
            { type: 'text', text: ' ' },
            { type: 'text', text: 'C', marks: [{ type: 'code' }] },
            { type: 'text', text: ' ' },
            { type: 'text', text: 'S', marks: [{ type: 'strike' }] },
            {
              type: 'text',
              text: ' L',
              marks: [{ type: 'link', attrs: { href: 'https://example.com' } }],
            },
          ],
        },
      ],
    };
    expect(JsonToAsciiDocConverter.convertToAsciiDoc(json)).toContain(
      '*B* _I_ +C+ [line-through]#S#',
    );
    expect(JsonToAsciiDocConverter.convertToAsciiDoc(json)).toContain(
      'link:https://example.com[ L]',
    );
  });

  it('converts lists', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'bulletList',
          content: [
            {
              type: 'listItem',
              content: [
                { type: 'paragraph', content: [{ type: 'text', text: 'A' }] },
                {
                  type: 'orderedList',
                  content: [
                    {
                      type: 'listItem',
                      content: [{ type: 'paragraph', content: [{ type: 'text', text: 'B' }] }],
                    },
                  ],
                },
              ],
            },
          ],
        },
      ],
    };
    expect(JsonToAsciiDocConverter.convertToAsciiDoc(json)).toContain('* A');
    expect(JsonToAsciiDocConverter.convertToAsciiDoc(json)).toContain('.. B');
  });

  it('converts code block and image and horizontal rule', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'codeBlock',
          attrs: { language: 'ts' },
          content: [{ type: 'text', text: 'const v = 1' }],
        },
        { type: 'image', attrs: { src: '/a.png', alt: 'alt' } },
        { type: 'horizontalRule' },
      ],
    };
    const out = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    expect(out).toContain('[source,ts]');
    expect(out).toContain('image::/a.png[alt]');
    expect(out).toContain("'''");
  });

  it('escapes table cell separators inside cell text', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'table',
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'A|B' }] }],
                },
              ],
            },
          ],
        },
      ],
    };

    const out = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    expect(out).toContain('| A\\|B');
  });

  it('converts image layout attributes', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'image',
          attrs: {
            src: '/a.png',
            alt: 'alt',
            width: '100%',
            align: 'left',
            float: 'right',
          },
        },
      ],
    };

    const out = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    expect(out).toContain('image::/a.png[alt,width=100%,align=left,float=right]');
  });

  it('separates adjacent image blocks from following blocks with blank lines', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        { type: 'image', attrs: { src: '/first.png', alt: 'first' } },
        { type: 'image', attrs: { src: '/second.png', alt: 'second' } },
        { type: 'heading', attrs: { level: 2 }, content: [{ type: 'text', text: 'Next' }] },
      ],
    };

    const out = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    expect(out).toContain('image::/first.png[first]\n\nimage::/second.png[second]\n\n=== Next');
  });

  it('converts admonition and raw block', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'admonition',
          attrs: { kind: 'NOTE' },
          content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Read me' }] }],
        },
        {
          type: 'rawAsciiDocBlock',
          attrs: { source: 'include::partial.adoc[]' },
        },
      ],
    };

    const out = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    expect(out).toContain('NOTE: Read me');
    expect(out).toContain('include::partial.adoc[]');
  });
});

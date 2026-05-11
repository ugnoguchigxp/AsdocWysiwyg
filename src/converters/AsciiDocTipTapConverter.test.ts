import { describe, expect, it } from 'vitest';

import { AsciiDocTipTapConverter } from './AsciiDocTipTapConverter';

describe('AsciiDocTipTapConverter', () => {
  it('detects asciidoc syntax', () => {
    expect(AsciiDocTipTapConverter.isAsciiDocText('== Heading')).toBe(true);
    expect(AsciiDocTipTapConverter.isAsciiDocText('image::a.png[alt]')).toBe(true);
    expect(AsciiDocTipTapConverter.isAsciiDocText('NOTE: message')).toBe(true);
    expect(AsciiDocTipTapConverter.isAsciiDocText('include::partial.adoc[]')).toBe(true);
    expect(AsciiDocTipTapConverter.isAsciiDocText('ifdef::backend-html5[]')).toBe(true);
    expect(AsciiDocTipTapConverter.isAsciiDocText('ifndef::backend-html5[]')).toBe(true);
    expect(AsciiDocTipTapConverter.isAsciiDocText('plain text only')).toBe(false);
  });

  it('parses headings, paragraph, list, and image', async () => {
    const input = `== Title

paragraph
* one
* two
image::https://example.com/a.png[alt]
`;

    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    expect(json.type).toBe('doc');
    expect(json.content?.[0]).toMatchObject({
      type: 'heading',
      attrs: { level: 1 },
    });
    expect(json.content?.[2]).toMatchObject({ type: 'bulletList' });
    expect(json.content?.[3]).toMatchObject({
      type: 'image',
      attrs: { src: 'https://example.com/a.png', alt: 'alt' },
    });
  });

  it('parses source code block and horizontal rule', async () => {
    const input = `[source,ts]
----
const value = 1
----

'''
`;
    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    expect(json.content?.[0]).toMatchObject({
      type: 'codeBlock',
      attrs: { language: 'ts' },
    });
    expect(json.content?.[1]).toMatchObject({ type: 'horizontalRule' });
  });

  it('roundtrips through exporter', async () => {
    const input = `== Heading

link:https://example.com[Example]
`;
    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    const asciidoc = AsciiDocTipTapConverter.tipTapJsonToAsciiDoc(json);
    expect(asciidoc).toContain('== Heading');
    expect(asciidoc).toContain('link:https://example.com[Example]');
  });

  it('parses admonition and keeps unresolved include as raw directive', async () => {
    const input = `NOTE: quick note

[WARNING]
====
multi line warning
====

include::partial.adoc[]
`;

    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    expect(json.content?.[0]).toMatchObject({
      type: 'admonition',
      attrs: { kind: 'NOTE' },
    });
    expect(json.content?.[1]).toMatchObject({
      type: 'admonition',
      attrs: { kind: 'WARNING' },
    });
    expect(json.content?.[2]).toMatchObject({
      type: 'rawAsciiDocBlock',
      attrs: { source: 'include::partial.adoc[]' },
    });
  });

  it('expands include and evaluates ifdef/ifndef directives', async () => {
    const input = `ifdef::backend-html5[]
include::partial.adoc[]
endif::backend-html5[]

ifndef::backend-html5[]
This line is conditionally rendered in Asciidoctor.
endif::backend-html5[]
`;

    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input, {
      includeMap: {
        'partial.adoc': 'Expanded include line.',
      },
    });

    expect(json.content?.[0]).toMatchObject({
      type: 'paragraph',
      content: [{ type: 'text', text: 'Expanded include line.' }],
    });
    expect(json.content?.length).toBe(1);
  });

  it('drops optional include when the include target is unresolved', async () => {
    const input = 'include::partial.adoc[opts=optional]';
    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    expect(json.content ?? []).toHaveLength(0);
  });

  it('parses table attributes and one-cell-per-line table rows', async () => {
    const input = `[cols="2*",options="header"]
|===
|Name
|Description

|Firefox
|Open source browser
|===
`;

    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    const table = json.content?.[0];
    expect(table).toMatchObject({ type: 'table' });
    expect(table?.content?.[0]?.content?.[0]).toMatchObject({ type: 'tableHeader' });
    expect(table?.content?.[1]?.content?.[0]?.content?.[0]).toMatchObject({
      type: 'paragraph',
      content: [{ type: 'text', text: 'Firefox' }],
    });
    expect(table?.content?.[1]?.content?.[1]?.content?.[0]).toMatchObject({
      type: 'paragraph',
      content: [{ type: 'text', text: 'Open source browser' }],
    });
  });

  it('parses image macro and block attributes with image macro precedence', async () => {
    const input = `[width=50%,align=left]
image::https://example.com/a.png[Preview,width=100%]
`;

    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    expect(json.content?.[0]).toMatchObject({
      type: 'image',
      attrs: {
        src: 'https://example.com/a.png',
        alt: 'Preview',
        width: '100%',
        align: 'left',
      },
    });
  });

  it('keeps float from image macro when both block attrs and image macro define layout', async () => {
    const input = `[width=55%,align=left]
image::https://example.com/a.png[Preview,width=100%,float=right]
`;

    const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(input);
    expect(json.content?.[0]).toMatchObject({
      type: 'image',
      attrs: {
        src: 'https://example.com/a.png',
        alt: 'Preview',
        width: '100%',
        align: 'left',
        float: 'right',
      },
    });
  });
});

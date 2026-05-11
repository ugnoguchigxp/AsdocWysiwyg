import { describe, expect, it } from 'vitest';
import { AdmonitionExtension } from './AdmonitionExtension';

describe('AdmonitionExtension', () => {
  it('should have correct name and group', () => {
    expect(AdmonitionExtension.name).toBe('admonition');
    expect(AdmonitionExtension.config.group).toBe('block');
  });

  it('should have default kind attribute', () => {
    const attributes = AdmonitionExtension.config.addAttributes?.();
    expect(attributes?.kind.default).toBe('NOTE');
  });

  it('should parse HTML with data-admonition attribute', () => {
    const parseHTML = AdmonitionExtension.config.parseHTML?.();
    expect(parseHTML).toBeDefined();
    if (!parseHTML) return;

    // biome-ignore lint/suspicious/noExplicitAny: internal TipTap structure
    const getAttrs = (parseHTML[0] as any).getAttrs;
    const element = document.createElement('div');
    element.setAttribute('data-admonition', 'WARNING');

    expect(getAttrs(element)).toEqual({ kind: 'WARNING' });
  });

  it('should use default kind if data-admonition is missing', () => {
    const parseHTML = AdmonitionExtension.config.parseHTML?.();
    // biome-ignore lint/suspicious/noExplicitAny: internal TipTap structure
    const getAttrs = (parseHTML?.[0] as any).getAttrs;
    const element = document.createElement('div');

    expect(getAttrs(element)).toEqual({ kind: 'NOTE' });
  });

  it('should render HTML with correct classes and structure', () => {
    const renderHTML = AdmonitionExtension.config.renderHTML;
    const HTMLAttributes = { 'data-foo': 'bar' };
    const node = { attrs: { kind: 'TIP' } };

    // biome-ignore lint/suspicious/noExplicitAny: internal TipTap structure
    const result = renderHTML?.({ HTMLAttributes, node: node as any }) as any[];

    expect(result[0]).toBe('div');
    expect(result[1]).toMatchObject({
      'data-admonition': 'TIP',
      class: 'asciidoc-admonition asciidoc-admonition-tip',
    });

    // Check label
    expect(result[2][0]).toBe('div');
    expect(result[2][1].class).toBe('asciidoc-admonition-label');
    expect(result[2][2]).toBe('TIP');

    // Check content placeholder
    expect(result[3][0]).toBe('div');
    expect(result[3][1].class).toBe('asciidoc-admonition-content');
    expect(result[3][2]).toBe(0);
  });

  it('should handle missing kind in renderHTML', () => {
    const renderHTML = AdmonitionExtension.config.renderHTML;
    // biome-ignore lint/suspicious/noExplicitAny: internal TipTap structure
    const result = renderHTML?.({ HTMLAttributes: {}, node: { attrs: {} } as any }) as any[];

    expect(result[1]).toMatchObject({
      'data-admonition': 'NOTE',
    });
  });
});

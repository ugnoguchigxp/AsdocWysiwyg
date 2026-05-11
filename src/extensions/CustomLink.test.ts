import { describe, expect, it } from 'vitest';
import { CustomLink } from './CustomLink';

describe('CustomLink', () => {
  it('should extend Link extension with custom attributes', () => {
    expect(CustomLink.name).toBe('link');
  });

  it('should have custom attributes', () => {
    const attributes = CustomLink.config.addAttributes?.();
    expect(attributes?.isReference).toBeDefined();
    expect(attributes?.referenceId).toBeDefined();
  });

  it('should parse isReference from HTML', () => {
    const attributes = CustomLink.config.addAttributes?.();
    // biome-ignore lint/suspicious/noExplicitAny: needed for testing internal TipTap attribute structure
    const isReference = attributes?.isReference as any;

    const el = document.createElement('a');
    el.setAttribute('data-is-reference', 'true');
    expect(isReference.parseHTML(el)).toBe(true);

    const el2 = document.createElement('a');
    el2.setAttribute('data-is-reference', 'false');
    expect(isReference.parseHTML(el2)).toBe(false);
  });

  it('should render isReference to HTML', () => {
    const attributes = CustomLink.config.addAttributes?.();
    // biome-ignore lint/suspicious/noExplicitAny: needed for testing internal TipTap attribute structure
    const isReference = attributes?.isReference as any;

    expect(isReference.renderHTML({ isReference: true })).toEqual({ 'data-is-reference': 'true' });
    expect(isReference.renderHTML({ isReference: false })).toEqual({});
  });

  it('should parse referenceId from HTML', () => {
    const attributes = CustomLink.config.addAttributes?.();
    // biome-ignore lint/suspicious/noExplicitAny: needed for testing internal TipTap attribute structure
    const referenceId = attributes?.referenceId as any;

    const el = document.createElement('a');
    el.setAttribute('data-reference-id', 'ref-1');
    expect(referenceId.parseHTML(el)).toBe('ref-1');
  });

  it('should render referenceId to HTML', () => {
    const attributes = CustomLink.config.addAttributes?.();
    // biome-ignore lint/suspicious/noExplicitAny: needed for testing internal TipTap attribute structure
    const referenceId = attributes?.referenceId as any;

    expect(referenceId.renderHTML({ referenceId: 'ref-1' })).toEqual({
      'data-reference-id': 'ref-1',
    });
    expect(referenceId.renderHTML({ referenceId: null })).toEqual({});
  });
});

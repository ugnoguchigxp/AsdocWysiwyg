import { describe, expect, it, vi } from 'vitest';
import { slugify } from './text';

describe('slugify', () => {
  it('should convert text to lowercase and replace spaces with hyphens', () => {
    expect(slugify('Hello World')).toBe('hello-world');
  });

  it('should remove accents and special characters', () => {
    expect(slugify('Crème Brulée!')).toBe('creme-brulee');
  });

  it('should support Japanese characters', () => {
    expect(slugify('こんにちは 世界')).toBe('こんにちは-世界');
    expect(slugify('カタカナ テスト')).toBe('カタカナ-テスト');
    expect(slugify('漢字のテスト')).toBe('漢字のテスト');
  });

  it('should handle multiple hyphens and trim them', () => {
    expect(slugify('---Hello---World---')).toBe('hello-world');
  });

  it('should return a fallback if the result is empty', () => {
    const mockDate = new Date('2024-01-01T00:00:00Z').getTime();
    vi.useFakeTimers();
    vi.setSystemTime(mockDate);

    expect(slugify('!!!')).toBe(`heading-${mockDate}`);

    vi.useRealTimers();
  });

  it('should handle mixed characters correctly', () => {
    expect(slugify('React & AsciiDoc: The Guide')).toBe('react-asciidoc-the-guide');
  });
});

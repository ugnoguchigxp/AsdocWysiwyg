import { describe, expect, it } from 'vitest';
import { SUPPORTED_LANGUAGES } from './constants';

describe('code block language constants', () => {
  it('includes a plain text fallback', () => {
    expect(SUPPORTED_LANGUAGES[0]).toEqual({ value: '', label: 'Plain Text' });
  });

  it('avoids duplicate language values', () => {
    const values = SUPPORTED_LANGUAGES.map((lang) => lang.value);
    expect(new Set(values).size).toBe(values.length);
  });
});

import { describe, expect, it } from 'vitest';
import * as entry from './index';

describe('index exports', () => {
  it('exposes core components and utilities', () => {
    expect(entry.AsdocEditor).toBeDefined();
    expect(entry.AsdocToolbar).toBeDefined();
    expect(entry.AsdocSyntaxStatus).toBeDefined();
    expect(entry.createLogger).toBeDefined();
    expect(entry.SelectionUtils).toBeDefined();
  });

  it('exposes emoji constants', () => {
    expect(entry.EMOJI_CATEGORIES.length).toBeGreaterThan(0);
    expect(entry.EMOJI_DATA.length).toBeGreaterThan(0);
    expect(entry.EMOJI_BY_CATEGORY.size).toBeGreaterThan(0);
  });
});

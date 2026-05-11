import { parseFragment, serialize } from 'parse5';

export const normalizeHtmlFragment = (html: string): string => {
  const parsed = parseFragment(html);
  const serialized = serialize(parsed);
  return serialized.replace(/\s+/g, ' ').trim();
};

import type { JSONContent } from '@tiptap/core';

import type { AsciiDocToTipTapOptions } from '../types/asciidoc';
import JsonToAsciiDocConverter from './JsonToAsciiDocConverter';

export type { AsciiDocIncludeResolver, AsciiDocToTipTapOptions } from '../types/asciidoc';

const HEADING_RE = /^(={2,6})\s+(.+)$/;
const IMAGE_RE = /^image::([^\[]+)\[(.*)\]$/;
const BULLET_RE = /^(\*+)\s+(.+)$/;
const ORDERED_RE = /^(\.+)\s+(.+)$/;
const SOURCE_RE = /^\[source(?:,([A-Za-z0-9_+-]+))?]$/;
const ADMONITION_INLINE_RE = /^(NOTE|TIP|IMPORTANT|WARNING|CAUTION):\s*(.*)$/;
const ADMONITION_BLOCK_RE = /^\[(NOTE|TIP|IMPORTANT|WARNING|CAUTION)]$/;
const RAW_DIRECTIVE_RE = /^(include::|ifdef::|ifndef::|ifeval::|endif::|toc::|:[^:]+:)/;
const CONDITIONAL_START_RE = /^(ifdef::|ifndef::|ifeval::)/;
const CONDITIONAL_END_RE = /^endif::/;
const INCLUDE_DIRECTIVE_RE = /^include::([^\[]+)\[(.*)\]$/;
const IFDEF_DIRECTIVE_RE = /^ifdef::([^\[]+)\[(.*)\]$/;
const IFNDEF_DIRECTIVE_RE = /^ifndef::([^\[]+)\[(.*)\]$/;
const IFEVAL_DIRECTIVE_RE = /^ifeval::\[(.+)]$/;
const ENDIF_DIRECTIVE_RE = /^endif::([^\[]*)\[(.*)\]$/;
const TABLE_ATTR_LINE_RE = /^\[(.+)]$/;
const COLS_ATTR_RE = /(?:^|,)\s*cols\s*=\s*("[^"]*"|[^,\]]+)/i;
const OPTIONS_ATTR_RE = /\b(?:options|opts)\s*=\s*("[^"]*"|[^,\]]+)/i;
const ATTR_ENTRY_RE = /^:([A-Za-z0-9_-]+):(?:\s*(.*))?$/;

type InlineMark = {
  type: string;
  attrs?: Record<string, unknown>;
};

const createTextNode = (text: string, marks?: InlineMark[]): JSONContent => {
  if (marks && marks.length > 0) {
    return {
      type: 'text',
      text,
      marks,
    };
  }
  return {
    type: 'text',
    text,
  };
};

const parseInline = (line: string): JSONContent[] => {
  const text = line ?? '';
  if (!text) {
    return [];
  }

  const nodes: JSONContent[] = [];
  let cursor = 0;
  const tokenRe =
    /link:([^\[]+)\[([^\]]+)]|\*([^*\n]+)\*|_([^_\n]+)_|\+([^+\n]+)\+|\[line-through]#([^#\n]+)#/g;

  while (cursor < text.length) {
    tokenRe.lastIndex = cursor;
    const match = tokenRe.exec(text);
    if (!match || match.index < cursor) {
      nodes.push(createTextNode(text.slice(cursor)));
      break;
    }

    if (match.index > cursor) {
      nodes.push(createTextNode(text.slice(cursor, match.index)));
    }

    if (match[1] && match[2]) {
      nodes.push(createTextNode(match[2], [{ type: 'link', attrs: { href: match[1] } }]));
    } else if (match[3]) {
      nodes.push(createTextNode(match[3], [{ type: 'bold' }]));
    } else if (match[4]) {
      nodes.push(createTextNode(match[4], [{ type: 'italic' }]));
    } else if (match[5]) {
      nodes.push(createTextNode(match[5], [{ type: 'code' }]));
    } else if (match[6]) {
      nodes.push(createTextNode(match[6], [{ type: 'strike' }]));
    }

    cursor = tokenRe.lastIndex;
  }

  return nodes;
};

const createParagraphNode = (line: string): JSONContent => ({
  type: 'paragraph',
  content: parseInline(line),
});

const parseTableCell = (cell: string): JSONContent => ({
  type: 'paragraph',
  content: parseInline(cell.trim()),
});

const stripQuotes = (value: string): string => {
  const trimmed = value.trim();
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  return trimmed;
};

const splitCommaAttributes = (value: string): string[] => {
  const parts: string[] = [];
  let current = '';
  let quote: '"' | "'" | null = null;

  for (let i = 0; i < value.length; i += 1) {
    const char = value[i];
    if ((char === '"' || char === "'") && quote === null) {
      quote = char;
      current += char;
      continue;
    }
    if (char === quote) {
      quote = null;
      current += char;
      continue;
    }
    if (char === ',' && quote === null) {
      parts.push(current.trim());
      current = '';
      continue;
    }
    current += char;
  }

  if (current.trim() || value.endsWith(',')) {
    parts.push(current.trim());
  }
  return parts.filter((part) => part.length > 0);
};

const parseImageMacro = (
  line: string,
): {
  src: string;
  alt: string;
  width?: string;
  align?: string;
  float?: string;
} | null => {
  const match = line.trim().match(IMAGE_RE);
  if (!match) return null;

  const src = match[1].trim();
  const attrBody = match[2]?.trim() ?? '';
  const parts = splitCommaAttributes(attrBody);
  const positional: string[] = [];
  const named = new Map<string, string>();

  for (const part of parts) {
    const equalIndex = part.indexOf('=');
    if (equalIndex > 0) {
      const key = part.slice(0, equalIndex).trim().toLowerCase();
      const rawValue = part.slice(equalIndex + 1).trim();
      named.set(key, stripQuotes(rawValue));
      continue;
    }
    positional.push(stripQuotes(part));
  }

  const parsed: {
    src: string;
    alt: string;
    width?: string;
    align?: string;
    float?: string;
  } = {
    src,
    alt: positional[0] ?? '',
  };

  const width = named.get('width') ?? named.get('scaledwidth') ?? positional[1];
  if (width) parsed.width = width;

  const align = named.get('align');
  if (align === 'left' || align === 'center' || align === 'right') {
    parsed.align = align;
  }

  const floatValue = named.get('float');
  if (floatValue === 'left' || floatValue === 'right') {
    parsed.float = floatValue;
  }

  return parsed;
};

const parseImageAttributeLine = (
  line: string,
): Partial<Record<'width' | 'align' | 'float', string>> => {
  const match = line.trim().match(TABLE_ATTR_LINE_RE);
  if (!match) return {};

  const parts = splitCommaAttributes(match[1]);
  const attrs: Partial<Record<'width' | 'align' | 'float', string>> = {};

  for (const part of parts) {
    const normalized = part.trim();
    if (!normalized) continue;

    if (normalized.startsWith('.')) {
      const roles = normalized
        .split('.')
        .map((role) => role.trim().toLowerCase())
        .filter(Boolean);
      if (roles.includes('left') || roles.includes('right')) {
        attrs.float = roles.includes('right') ? 'right' : 'left';
      }
      continue;
    }

    const equalIndex = normalized.indexOf('=');
    if (equalIndex <= 0) continue;
    const key = normalized.slice(0, equalIndex).trim().toLowerCase();
    const value = stripQuotes(normalized.slice(equalIndex + 1));
    if (!value) continue;

    if (key === 'width' || key === 'scaledwidth') {
      attrs.width = value;
    } else if (key === 'align' && (value === 'left' || value === 'center' || value === 'right')) {
      attrs.align = value;
    } else if (key === 'float' && (value === 'left' || value === 'right')) {
      attrs.float = value;
    }
  }

  return attrs;
};

const parseTableOptionsLine = (line: string): { hasHeader: boolean; columnCount?: number } => {
  const match = line.trim().match(TABLE_ATTR_LINE_RE);
  if (!match) {
    return { hasHeader: false };
  }

  const inner = match[1];
  const hasHeader =
    /(^|[,%])\s*header(\s*[,%]|$)/i.test(inner) ||
    (() => {
      const options = inner.match(OPTIONS_ATTR_RE);
      if (!options) return false;
      return stripQuotes(options[1])
        .split(',')
        .map((part) => part.trim().toLowerCase())
        .includes('header');
    })();

  let columnCount: number | undefined;
  const cols = inner.match(COLS_ATTR_RE);
  if (cols) {
    const colsValue = stripQuotes(cols[1]);
    if (/^\d+\*$/.test(colsValue)) {
      columnCount = Number.parseInt(colsValue, 10);
    } else if (/^\d+$/.test(colsValue)) {
      columnCount = Number.parseInt(colsValue, 10);
    } else if (colsValue.includes(',')) {
      columnCount = colsValue
        .split(',')
        .map((part) => part.trim())
        .filter(Boolean).length;
    }
  }

  if (columnCount && columnCount > 0) {
    return { hasHeader, columnCount };
  }
  return { hasHeader };
};

const splitTableCellsFromLine = (line: string): string[] => {
  const cells: string[] = [];
  let current = '';
  let inCell = false;

  for (let i = 0; i < line.length; i += 1) {
    const char = line[i];

    if (char === '\\' && line[i + 1] === '|') {
      if (inCell) current += '|';
      i += 1;
      continue;
    }

    if (char === '|') {
      if (inCell) {
        cells.push(current.trim());
        current = '';
      } else {
        inCell = true;
      }
      continue;
    }

    if (inCell) {
      current += char;
    }
  }

  if (inCell) {
    cells.push(current.trim());
  }

  return cells;
};

const parseTableBlock = (
  lines: string[],
  startIndex: number,
  options: { hasHeader: boolean; columnCount?: number },
): { node: JSONContent | null; nextIndex: number } => {
  const innerLines: string[] = [];
  let index = startIndex + 1;

  while (index < lines.length && lines[index].trim() !== '|===') {
    innerLines.push(lines[index]);
    index += 1;
  }

  if (index < lines.length && lines[index].trim() === '|===') {
    index += 1;
  }

  const firstContentLineIndex = innerLines.findIndex((line) => line.trim().length > 0);
  const hasImplicitHeader =
    firstContentLineIndex >= 0 &&
    firstContentLineIndex + 1 < innerLines.length &&
    innerLines[firstContentLineIndex + 1].trim().length === 0;

  const inferredColumnCount =
    options.columnCount ??
    (() => {
      for (const line of innerLines) {
        const cells = splitTableCellsFromLine(line);
        if (cells.length > 0) {
          return cells.length;
        }
      }
      return 0;
    })();

  if (inferredColumnCount <= 0) {
    return { node: null, nextIndex: index };
  }

  const flatCells: string[] = [];
  for (const line of innerLines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    const cells = splitTableCellsFromLine(line);
    if (cells.length > 0) {
      flatCells.push(...cells);
      continue;
    }

    if (flatCells.length > 0) {
      const last = flatCells.length - 1;
      flatCells[last] = `${flatCells[last]} ${trimmed}`.trim();
    }
  }

  if (flatCells.length === 0) {
    return { node: null, nextIndex: index };
  }

  const rows: string[][] = [];
  for (let cursor = 0; cursor < flatCells.length; cursor += inferredColumnCount) {
    const row = flatCells.slice(cursor, cursor + inferredColumnCount);
    while (row.length < inferredColumnCount) {
      row.push('');
    }
    rows.push(row);
  }

  const hasHeader = options.hasHeader || hasImplicitHeader;
  const tableRows = rows.map((row, rowIndex) => {
    const cellType = hasHeader && rowIndex === 0 ? 'tableHeader' : 'tableCell';
    return {
      type: 'tableRow',
      content: row.map((cell) => ({
        type: cellType,
        content: [parseTableCell(cell)],
      })),
    };
  });

  return {
    node: { type: 'table', content: tableRows },
    nextIndex: index,
  };
};

const parseConditionalRawBlock = (
  lines: string[],
  startIndex: number,
): { source: string; nextIndex: number } => {
  const collected: string[] = [];
  let depth = 0;
  let index = startIndex;

  while (index < lines.length) {
    const raw = lines[index];
    const trimmed = raw.trim();

    if (CONDITIONAL_START_RE.test(trimmed)) {
      depth += 1;
    }

    collected.push(raw);

    if (CONDITIONAL_END_RE.test(trimmed)) {
      depth -= 1;
      if (depth <= 0) {
        index += 1;
        break;
      }
    }

    index += 1;
  }

  return {
    source: collected.join('\n'),
    nextIndex: index,
  };
};

const buildInitialAttributes = (options?: AsciiDocToTipTapOptions): Map<string, string> => {
  const attributes = new Map<string, string>();
  const backendRaw = options?.attributes?.backend;
  const backend =
    typeof backendRaw === 'string' && backendRaw.trim().length > 0 ? backendRaw.trim() : 'html5';

  attributes.set('asciidoctor', '');
  attributes.set('backend', backend);
  attributes.set(`backend-${backend}`, '');

  if (options?.attributes) {
    for (const [key, value] of Object.entries(options.attributes)) {
      const normalizedKey = key.trim();
      if (!normalizedKey) continue;
      if (value === false || value === null || value === undefined) {
        attributes.delete(normalizedKey);
        continue;
      }
      attributes.set(normalizedKey, value === true ? '' : String(value));
    }
  }

  const runtimeBackend = attributes.get('backend');
  if (runtimeBackend) {
    attributes.set(`backend-${runtimeBackend}`, '');
  }

  return attributes;
};

const substituteAttributes = (value: string, attributes: Map<string, string>): string =>
  value.replace(/\{([A-Za-z0-9_-]+)}/g, (full, name) => {
    const next = attributes.get(name);
    return next === undefined ? full : next;
  });

const parseDirectiveAttributes = (raw: string): Record<string, string> => {
  if (!raw.trim()) return {};
  const attrs: Record<string, string> = {};
  const parts = splitCommaAttributes(raw);
  for (const part of parts) {
    const equalIndex = part.indexOf('=');
    if (equalIndex > 0) {
      const key = part.slice(0, equalIndex).trim().toLowerCase();
      const value = stripQuotes(part.slice(equalIndex + 1));
      if (key) attrs[key] = value;
      continue;
    }
    const normalized = part.trim().toLowerCase();
    if (normalized) {
      attrs[normalized] = '';
    }
  }
  return attrs;
};

const isOptionalInclude = (attrs: Record<string, string>): boolean => {
  const optsRaw = attrs.opts ?? attrs.options ?? '';
  if (!optsRaw) return false;
  return optsRaw
    .split(',')
    .map((part) => part.trim().toLowerCase())
    .includes('optional');
};

const evalIfdefExpr = (target: string, attributes: Map<string, string>): boolean => {
  const normalized = target.trim();
  if (!normalized) return false;

  const operator = normalized.includes('+') ? '+' : normalized.includes(',') ? ',' : null;
  const tokens = (operator ? normalized.split(operator) : [normalized])
    .map((token) => token.trim())
    .filter(Boolean);

  if (tokens.length === 0) return false;
  const hasAttribute = (name: string) => attributes.has(name);
  if (operator === '+') {
    return tokens.every((token) => hasAttribute(token));
  }
  if (operator === ',') {
    return tokens.some((token) => hasAttribute(token));
  }
  return hasAttribute(tokens[0]);
};

const parseConditionValue = (raw: string, attributes: Map<string, string>): number | string => {
  const substituted = substituteAttributes(raw.trim(), attributes).trim();
  const unquoted =
    (substituted.startsWith('"') && substituted.endsWith('"')) ||
    (substituted.startsWith("'") && substituted.endsWith("'"))
      ? substituted.slice(1, -1)
      : substituted;
  if (/^-?\d+(\.\d+)?$/.test(unquoted)) {
    return Number(unquoted);
  }
  return unquoted;
};

const evaluateIfeval = (expression: string, attributes: Map<string, string>): boolean | null => {
  const match = expression.match(/^\s*(.+?)\s*(==|!=|>=|<=|>|<)\s*(.+?)\s*$/);
  if (!match) return null;

  const left = parseConditionValue(match[1], attributes);
  const right = parseConditionValue(match[3], attributes);
  const op = match[2];

  if (typeof left === 'number' && typeof right === 'number') {
    switch (op) {
      case '==':
        return left === right;
      case '!=':
        return left !== right;
      case '>=':
        return left >= right;
      case '<=':
        return left <= right;
      case '>':
        return left > right;
      case '<':
        return left < right;
      default:
        return null;
    }
  }

  const leftText = String(left);
  const rightText = String(right);
  switch (op) {
    case '==':
      return leftText === rightText;
    case '!=':
      return leftText !== rightText;
    case '>=':
      return leftText >= rightText;
    case '<=':
      return leftText <= rightText;
    case '>':
      return leftText > rightText;
    case '<':
      return leftText < rightText;
    default:
      return null;
  }
};

type ConditionFrame = {
  parentActive: boolean;
  passes: boolean;
};

const preprocessAsciiDoc = async (
  source: string,
  options: AsciiDocToTipTapOptions,
  attributes: Map<string, string>,
  includeStack: string[],
): Promise<string> => {
  const normalized = source.replace(/\r\n/g, '\n');
  const lines = normalized.split('\n');
  const out: string[] = [];
  const frames: ConditionFrame[] = [];
  const preserve = options.preserveUnresolvedDirectives ?? true;
  const maxIncludeDepth = options.maxIncludeDepth ?? 16;

  const isActive = (): boolean =>
    frames.length === 0
      ? true
      : frames[frames.length - 1].parentActive && frames[frames.length - 1].passes;

  const appendText = (text: string) => {
    if (text === undefined || text === null) return;
    const expanded = text.replace(/\r\n/g, '\n').split('\n');
    out.push(...expanded);
  };

  for (let index = 0; index < lines.length; index += 1) {
    const line = lines[index];
    const trimmed = line.trim();

    const ifdefMatch = trimmed.match(IFDEF_DIRECTIVE_RE);
    if (ifdefMatch) {
      const parentActive = isActive();
      const condition = evalIfdefExpr(ifdefMatch[1], attributes);
      const inlineBody = ifdefMatch[2]?.trim() ?? '';
      if (inlineBody.length > 0) {
        if (parentActive && condition) {
          appendText(inlineBody);
        }
        continue;
      }
      frames.push({
        parentActive,
        passes: condition,
      });
      continue;
    }

    const ifndefMatch = trimmed.match(IFNDEF_DIRECTIVE_RE);
    if (ifndefMatch) {
      const parentActive = isActive();
      const condition = !evalIfdefExpr(ifndefMatch[1], attributes);
      const inlineBody = ifndefMatch[2]?.trim() ?? '';
      if (inlineBody.length > 0) {
        if (parentActive && condition) {
          appendText(inlineBody);
        }
        continue;
      }
      frames.push({
        parentActive,
        passes: condition,
      });
      continue;
    }

    const ifevalMatch = trimmed.match(IFEVAL_DIRECTIVE_RE);
    if (ifevalMatch) {
      const parentActive = isActive();
      const condition = evaluateIfeval(ifevalMatch[1], attributes);
      if (condition === null) {
        if (parentActive && preserve) {
          const raw = parseConditionalRawBlock(lines, index);
          appendText(raw.source);
          index = raw.nextIndex - 1;
        }
        continue;
      }
      frames.push({
        parentActive,
        passes: condition,
      });
      continue;
    }

    if (ENDIF_DIRECTIVE_RE.test(trimmed)) {
      if (frames.length === 0) {
        if (preserve) {
          appendText(line);
        }
        continue;
      }
      frames.pop();
      continue;
    }

    if (!isActive()) {
      continue;
    }

    const attrMatch = trimmed.match(ATTR_ENTRY_RE);
    if (attrMatch) {
      const name = attrMatch[1].trim();
      const rawValue = attrMatch[2] ?? '';
      if (rawValue.trim() === '!') {
        attributes.delete(name);
      } else {
        attributes.set(name, substituteAttributes(rawValue, attributes).trim());
      }
      continue;
    }

    const includeMatch = trimmed.match(INCLUDE_DIRECTIVE_RE);
    if (includeMatch) {
      const rawTarget = includeMatch[1].trim();
      const includeAttrs = parseDirectiveAttributes(includeMatch[2] ?? '');
      const optional = isOptionalInclude(includeAttrs);
      const target = substituteAttributes(rawTarget, attributes);

      let includeSource: string | null | undefined;
      const cyclic = includeStack.includes(target);
      const overDepth = includeStack.length >= maxIncludeDepth;

      if (!cyclic && !overDepth) {
        if (options.includeResolver) {
          includeSource = await options.includeResolver(target, includeAttrs, {
            includeStack,
            depth: includeStack.length,
          });
        } else if (
          options.includeMap &&
          Object.prototype.hasOwnProperty.call(options.includeMap, target)
        ) {
          includeSource = options.includeMap[target];
        }
      }

      if (typeof includeSource === 'string') {
        const expanded = await preprocessAsciiDoc(includeSource, options, attributes, [
          ...includeStack,
          target,
        ]);
        appendText(expanded);
        continue;
      }

      if (!optional && preserve) {
        appendText(line);
      }
      continue;
    }
    appendText(substituteAttributes(line, attributes));
  }

  return out.join('\n');
};

const parseListBlock = (
  lines: string[],
  startIndex: number,
): { node: JSONContent | null; nextIndex: number } => {
  const first = lines[startIndex]?.trim();
  if (!first) {
    return { node: null, nextIndex: startIndex + 1 };
  }

  const firstBullet = first.match(BULLET_RE);
  const firstOrdered = first.match(ORDERED_RE);
  if (!firstBullet && !firstOrdered) {
    return { node: null, nextIndex: startIndex };
  }

  const isBullet = !!firstBullet;
  const rootDepth = (firstBullet?.[1].length ?? firstOrdered?.[1].length ?? 1) - 1;
  const rootType = isBullet ? 'bulletList' : 'orderedList';
  const markerRe = isBullet ? BULLET_RE : ORDERED_RE;

  type Frame = { depth: number; list: JSONContent };
  const rootList: JSONContent = { type: rootType, content: [] };
  const stack: Frame[] = [{ depth: rootDepth, list: rootList }];
  let index = startIndex;

  const pushItem = (depth: number, text: string) => {
    while (stack.length > 0 && stack[stack.length - 1].depth > depth) {
      stack.pop();
    }

    while (stack.length > 0 && stack[stack.length - 1].depth < depth) {
      const parent = stack[stack.length - 1];
      const parentItems = parent.list.content ?? [];
      const lastItem = parentItems[parentItems.length - 1];
      if (!lastItem || lastItem.type !== 'listItem') {
        break;
      }
      const nestedList: JSONContent = { type: rootType, content: [] };
      lastItem.content = [...(lastItem.content ?? []), nestedList];
      stack.push({ depth: parent.depth + 1, list: nestedList });
    }

    const target = stack[stack.length - 1];
    const listItem: JSONContent = {
      type: 'listItem',
      content: [{ type: 'paragraph', content: parseInline(text) }],
    };
    target.list.content = [...(target.list.content ?? []), listItem];
  };

  while (index < lines.length) {
    const raw = lines[index];
    const line = raw.trim();
    if (!line) {
      index += 1;
      break;
    }
    const match = line.match(markerRe);
    if (!match) {
      break;
    }

    const depth = match[1].length - 1;
    pushItem(depth, match[2]);
    index += 1;
  }

  return { node: rootList, nextIndex: index };
};

export class AsciiDocTipTapConverter {
  private constructor() {
    // Intentionally empty.
  }

  static isAsciiDocText(text: string): boolean {
    if (!text) return false;
    return (
      /^(={2,6})\s/m.test(text) ||
      /^image::/m.test(text) ||
      /^\[source(?:,[^\]]+)?]/m.test(text) ||
      /^\*+\s/m.test(text) ||
      /^\.+\s/m.test(text) ||
      /^\|===/m.test(text) ||
      /^\[(?:%header|.*cols\s*=|.*options\s*=|.*opts\s*=).*\]$/m.test(text) ||
      /^____$/m.test(text) ||
      /^'''$/m.test(text) ||
      /^\[(NOTE|TIP|IMPORTANT|WARNING|CAUTION)]$/m.test(text) ||
      /^(NOTE|TIP|IMPORTANT|WARNING|CAUTION):\s/m.test(text) ||
      RAW_DIRECTIVE_RE.test(text)
    );
  }

  static async asciidocToTipTapJson(
    asciidoc: string,
    options?: AsciiDocToTipTapOptions,
  ): Promise<JSONContent> {
    if (!asciidoc || !asciidoc.trim()) {
      return { type: 'doc', content: [] };
    }

    const attributeState = buildInitialAttributes(options);
    const preprocessed = await preprocessAsciiDoc(asciidoc, options ?? {}, attributeState, []);
    const lines = preprocessed.replace(/\r\n/g, '\n').split('\n');
    const content: JSONContent[] = [];
    let index = 0;

    while (index < lines.length) {
      const currentRaw = lines[index];
      const current = currentRaw.trim();

      if (!current) {
        index += 1;
        continue;
      }

      const heading = current.match(HEADING_RE);
      if (heading) {
        content.push({
          type: 'heading',
          attrs: { level: Math.max(1, heading[1].length - 1) },
          content: parseInline(heading[2]),
        });
        index += 1;
        continue;
      }

      const source = current.match(SOURCE_RE);
      if (source && lines[index + 1]?.trim() === '----') {
        const codeLines: string[] = [];
        index += 2;
        while (index < lines.length && lines[index].trim() !== '----') {
          codeLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length && lines[index].trim() === '----') {
          index += 1;
        }
        content.push({
          type: 'codeBlock',
          attrs: { language: source[1] || null },
          content: [{ type: 'text', text: codeLines.join('\n') }],
        });
        continue;
      }

      const admonitionInline = current.match(ADMONITION_INLINE_RE);
      if (admonitionInline) {
        content.push({
          type: 'admonition',
          attrs: { kind: admonitionInline[1] },
          content: [createParagraphNode(admonitionInline[2])],
        });
        index += 1;
        continue;
      }

      const admonitionBlock = current.match(ADMONITION_BLOCK_RE);
      if (admonitionBlock && lines[index + 1]?.trim() === '====') {
        const blockLines: string[] = [];
        index += 2;
        while (index < lines.length && lines[index].trim() !== '====') {
          blockLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length && lines[index].trim() === '====') {
          index += 1;
        }
        const blockContent = blockLines
          .join('\n')
          .split('\n\n')
          .map((chunk) => chunk.trim())
          .filter(Boolean)
          .map((chunk) => createParagraphNode(chunk));
        content.push({
          type: 'admonition',
          attrs: { kind: admonitionBlock[1] },
          content: blockContent.length > 0 ? blockContent : [createParagraphNode('')],
        });
        continue;
      }

      if (current === '----') {
        const codeLines: string[] = [];
        index += 1;
        while (index < lines.length && lines[index].trim() !== '----') {
          codeLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length && lines[index].trim() === '----') {
          index += 1;
        }
        content.push({
          type: 'codeBlock',
          attrs: { language: null },
          content: [{ type: 'text', text: codeLines.join('\n') }],
        });
        continue;
      }

      if (current === '____') {
        const quoteLines: string[] = [];
        index += 1;
        while (index < lines.length && lines[index].trim() !== '____') {
          quoteLines.push(lines[index]);
          index += 1;
        }
        if (index < lines.length && lines[index].trim() === '____') {
          index += 1;
        }
        const quoteContent = quoteLines
          .join('\n')
          .split('\n\n')
          .map((chunk) => chunk.trim())
          .filter(Boolean)
          .map((chunk) => createParagraphNode(chunk));
        content.push({
          type: 'blockquote',
          content: quoteContent.length > 0 ? quoteContent : [createParagraphNode('')],
        });
        continue;
      }

      if (current === '|===') {
        const parsed = parseTableBlock(lines, index, { hasHeader: false });
        if (parsed.node) {
          content.push(parsed.node);
        }
        index = parsed.nextIndex;
        continue;
      }

      if (TABLE_ATTR_LINE_RE.test(current) && lines[index + 1]?.trim() === '|===') {
        const tableOptions = parseTableOptionsLine(current);
        const parsed = parseTableBlock(lines, index + 1, tableOptions);
        if (parsed.node) {
          content.push(parsed.node);
          index = parsed.nextIndex;
          continue;
        }
      }

      if (current === "'''") {
        content.push({ type: 'horizontalRule' });
        index += 1;
        continue;
      }

      if (TABLE_ATTR_LINE_RE.test(current) && IMAGE_RE.test(lines[index + 1]?.trim() || '')) {
        const image = parseImageMacro(lines[index + 1].trim());
        if (image) {
          const extraAttrs = parseImageAttributeLine(current);
          content.push({
            type: 'image',
            attrs: {
              ...extraAttrs,
              ...image,
            },
          });
          index += 2;
          continue;
        }
      }

      const image = parseImageMacro(current);
      if (image) {
        content.push({
          type: 'image',
          attrs: image,
        });
        index += 1;
        continue;
      }

      if (RAW_DIRECTIVE_RE.test(current)) {
        if (CONDITIONAL_START_RE.test(current)) {
          const conditional = parseConditionalRawBlock(lines, index);
          content.push({
            type: 'rawAsciiDocBlock',
            attrs: { source: conditional.source },
            content: [{ type: 'text', text: conditional.source }],
          });
          index = conditional.nextIndex;
          continue;
        }

        content.push({
          type: 'rawAsciiDocBlock',
          attrs: { source: currentRaw },
          content: [{ type: 'text', text: currentRaw }],
        });
        index += 1;
        continue;
      }

      const list = parseListBlock(lines, index);
      if (list.node) {
        content.push(list.node);
        index = list.nextIndex;
        continue;
      }

      const paragraphLines: string[] = [currentRaw];
      index += 1;
      while (index < lines.length) {
        const probe = lines[index].trim();
        if (!probe) {
          index += 1;
          break;
        }
        if (
          HEADING_RE.test(probe) ||
          SOURCE_RE.test(probe) ||
          ADMONITION_INLINE_RE.test(probe) ||
          ADMONITION_BLOCK_RE.test(probe) ||
          probe === '----' ||
          probe === '____' ||
          probe === '|===' ||
          probe === "'''" ||
          IMAGE_RE.test(probe) ||
          BULLET_RE.test(probe) ||
          ORDERED_RE.test(probe) ||
          RAW_DIRECTIVE_RE.test(probe)
        ) {
          break;
        }
        paragraphLines.push(lines[index]);
        index += 1;
      }
      content.push(createParagraphNode(paragraphLines.join(' ')));
    }

    return {
      type: 'doc',
      content,
    };
  }

  static tipTapJsonToAsciiDoc(json: JSONContent): string {
    return JsonToAsciiDocConverter.convertToAsciiDoc(json);
  }
}

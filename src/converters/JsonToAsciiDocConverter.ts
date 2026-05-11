import type { JSONContent } from '@tiptap/react';

import { createLogger } from '../utils/logger';

const log = createLogger('JsonToAsciiDocConverter');

export class JsonToAsciiDocConverter {
  private constructor() {
    // Intentionally empty.
  }

  static convertToAsciiDoc(json: JSONContent): string {
    if (!json || !json.content) {
      return '';
    }
    return JsonToAsciiDocConverter.processNodes(json.content).trimEnd();
  }

  private static processNodes(nodes: JSONContent[], depth = 0): string {
    return nodes.map((node) => JsonToAsciiDocConverter.processNode(node, depth)).join('');
  }

  private static processNode(node: JSONContent, depth = 0): string {
    if (!node.type) return '';

    switch (node.type) {
      case 'paragraph':
        return JsonToAsciiDocConverter.processParagraph(node, depth);
      case 'heading':
        return JsonToAsciiDocConverter.processHeading(node);
      case 'bulletList':
        return JsonToAsciiDocConverter.processList(node, depth, '*');
      case 'orderedList':
        return JsonToAsciiDocConverter.processList(node, depth, '.');
      case 'listItem':
        return JsonToAsciiDocConverter.processListItem(node, depth, '*');
      case 'blockquote':
        return JsonToAsciiDocConverter.processBlockquote(node, depth);
      case 'admonition':
        return JsonToAsciiDocConverter.processAdmonition(node, depth);
      case 'codeBlock':
        return JsonToAsciiDocConverter.processCodeBlock(node);
      case 'rawAsciiDocBlock':
        return JsonToAsciiDocConverter.processRawAsciiDocBlock(node);
      case 'table':
        return JsonToAsciiDocConverter.processTable(node);
      case 'horizontalRule':
        return "\n'''\n\n";
      case 'hardBreak':
        return '\n';
      case 'image':
        return JsonToAsciiDocConverter.processImage(node);
      case 'text':
        return JsonToAsciiDocConverter.processText(node);
      default:
        log.warn(`Unsupported node type: ${node.type}`);
        return node.content ? JsonToAsciiDocConverter.processNodes(node.content, depth) : '';
    }
  }

  private static processParagraph(node: JSONContent, depth: number): string {
    const content = node.content ? JsonToAsciiDocConverter.processNodes(node.content, depth) : '';
    return `${content}\n\n`;
  }

  private static processHeading(node: JSONContent): string {
    const level = Math.min(Math.max(Number(node.attrs?.level || 1), 1), 5);
    const marker = '='.repeat(level + 1);
    const content = node.content ? JsonToAsciiDocConverter.processNodes(node.content) : '';
    return `${marker} ${content}\n\n`;
  }

  private static processList(node: JSONContent, depth: number, markerChar: '*' | '.'): string {
    const items = node.content || [];
    return `${items
      .map((item) => JsonToAsciiDocConverter.processListItem(item, depth, markerChar))
      .join('')}\n`;
  }

  private static processListItem(node: JSONContent, depth: number, markerChar: '*' | '.'): string {
    const marker = markerChar.repeat(depth + 1);
    const children = node.content || [];

    let firstLine = '';
    const rest: JSONContent[] = [];

    for (const child of children) {
      if (child.type === 'paragraph' && firstLine === '') {
        firstLine = child.content ? JsonToAsciiDocConverter.processNodes(child.content).trim() : '';
        continue;
      }
      rest.push(child);
    }

    let output = `${marker} ${firstLine}\n`;
    for (const child of rest) {
      if (child.type === 'bulletList') {
        output += JsonToAsciiDocConverter.processList(child, depth + 1, '*');
        continue;
      }
      if (child.type === 'orderedList') {
        output += JsonToAsciiDocConverter.processList(child, depth + 1, '.');
        continue;
      }
      output += JsonToAsciiDocConverter.processNode(child, depth + 1);
    }

    return output;
  }

  private static processBlockquote(node: JSONContent, depth: number): string {
    const content = node.content ? JsonToAsciiDocConverter.processNodes(node.content, depth) : '';
    const normalized = content.trimEnd();
    return `____\n${normalized}\n____\n\n`;
  }

  private static processAdmonition(node: JSONContent, depth: number): string {
    const kind = String(node.attrs?.kind || 'NOTE').toUpperCase();
    const content = node.content
      ? JsonToAsciiDocConverter.processNodes(node.content, depth).trim()
      : '';
    if (!content) {
      return `${kind}: \n\n`;
    }
    if (!content.includes('\n')) {
      return `${kind}: ${content}\n\n`;
    }
    return `[${kind}]\n====\n${content}\n====\n\n`;
  }

  private static processRawAsciiDocBlock(node: JSONContent): string {
    const source =
      (node.content ? JsonToAsciiDocConverter.processNodes(node.content).trim() : '') ||
      String(node.attrs?.source || '').trim();
    if (!source) {
      return '\n';
    }
    return `${source}\n\n`;
  }

  private static processCodeBlock(node: JSONContent): string {
    const language = String(node.attrs?.language || '').trim();
    const content = node.content ? JsonToAsciiDocConverter.processNodes(node.content).trim() : '';
    if (!language) {
      return `----\n${content}\n----\n\n`;
    }
    return `[source,${language}]\n----\n${content}\n----\n\n`;
  }

  private static processTable(node: JSONContent): string {
    if (!node.content || node.content.length === 0) return '';

    const rows = node.content
      .map((row) => {
        const cells =
          row.content?.map((cell) => {
            const text = cell.content
              ? JsonToAsciiDocConverter.processNodes(cell.content).replace(/\n+/g, ' ').trim()
              : '';
            if (text.length === 0) return ' ';
            return text.replace(/\|/g, '\\|');
          }) || [];
        return `| ${cells.join(' | ')}`;
      })
      .join('\n');

    return `|===\n${rows}\n|===\n\n`;
  }

  private static processImage(node: JSONContent): string {
    const src = String(node.attrs?.src || '');
    const alt = String(node.attrs?.alt || '');
    const width = String(node.attrs?.width || '').trim();
    const align = String(node.attrs?.align || '').trim();
    const float = String(node.attrs?.float || '').trim();

    const attributes: string[] = [];
    if (alt) {
      attributes.push(alt);
    }
    if (width && width !== 'auto') {
      attributes.push(`width=${width}`);
    }
    if (align && align !== 'center') {
      attributes.push(`align=${align}`);
    }
    if (float && float !== 'none') {
      attributes.push(`float=${float}`);
    }

    return `image::${src}[${attributes.join(',')}]\n\n`;
  }

  private static processText(node: JSONContent): string {
    let text = node.text || '';

    for (const mark of node.marks || []) {
      switch (mark.type) {
        case 'bold':
          text = `*${text}*`;
          break;
        case 'italic':
          text = `_${text}_`;
          break;
        case 'code':
          text = `+${text}+`;
          break;
        case 'strike':
          text = `[line-through]#${text}#`;
          break;
        case 'link': {
          const href = String(mark.attrs?.href || '#');
          text = `link:${href}[${text}]`;
          break;
        }
      }
    }

    return text;
  }

  static downloadAsAsciiDoc(json: JSONContent, filename = 'document.adoc'): void {
    const asciiDocContent = JsonToAsciiDocConverter.convertToAsciiDoc(json);
    if (!asciiDocContent.trim()) {
      log.warn('Empty content, skipping download');
      return;
    }

    const blob = new Blob([asciiDocContent], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename.endsWith('.adoc') ? filename : `${filename}.adoc`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  }
}

export default JsonToAsciiDocConverter;

import { Node, mergeAttributes } from '@tiptap/core';

export type AdmonitionKind = 'NOTE' | 'TIP' | 'IMPORTANT' | 'WARNING' | 'CAUTION';

export const AdmonitionExtension = Node.create({
  name: 'admonition',
  group: 'block',
  content: 'block+',
  defining: true,

  addAttributes() {
    return {
      kind: {
        default: 'NOTE',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-admonition]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            kind: (el.getAttribute('data-admonition') || 'NOTE').toUpperCase(),
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes, node }) {
    const kind = String(node.attrs.kind || 'NOTE').toUpperCase();
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-admonition': kind,
        class: `asciidoc-admonition asciidoc-admonition-${kind.toLowerCase()}`,
      }),
      ['div', { class: 'asciidoc-admonition-label' }, kind],
      ['div', { class: 'asciidoc-admonition-content' }, 0],
    ];
  },
});

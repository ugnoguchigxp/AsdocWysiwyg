import { Node, mergeAttributes } from '@tiptap/core';

export const RawAsciiDocBlockExtension = Node.create({
  name: 'rawAsciiDocBlock',
  group: 'block',
  content: 'text*',
  marks: '',
  code: true,
  defining: true,

  addAttributes() {
    return {
      source: {
        default: '',
      },
    };
  },

  parseHTML() {
    return [
      {
        tag: 'div[data-raw-asciidoc]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            source: el.textContent || '',
          };
        },
      },
      {
        tag: 'pre[data-raw-asciidoc]',
        getAttrs: (element) => {
          const el = element as HTMLElement;
          return {
            source: el.textContent || '',
          };
        },
      },
    ];
  },

  renderHTML({ HTMLAttributes }) {
    return [
      'div',
      mergeAttributes(HTMLAttributes, {
        'data-raw-asciidoc': 'true',
        class: 'asciidoc-raw-block',
      }),
      0,
    ];
  },
});

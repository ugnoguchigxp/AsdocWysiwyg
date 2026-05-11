import { Extension, textblockTypeInputRule } from '@tiptap/core';

export const createAsciiDocShortcutsExtension = () =>
  Extension.create({
    name: 'asciidocShortcuts',

    addInputRules() {
      const rules = [];

      if (this.editor.schema.nodes.heading) {
        rules.push(
          textblockTypeInputRule({
            find: /^==\s$/,
            type: this.editor.schema.nodes.heading,
            getAttributes: {
              level: 1,
            },
          }),
          textblockTypeInputRule({
            find: /^===\s$/,
            type: this.editor.schema.nodes.heading,
            getAttributes: {
              level: 2,
            },
          }),
          textblockTypeInputRule({
            find: /^====\s$/,
            type: this.editor.schema.nodes.heading,
            getAttributes: {
              level: 3,
            },
          }),
          textblockTypeInputRule({
            find: /^=====\s$/,
            type: this.editor.schema.nodes.heading,
            getAttributes: {
              level: 4,
            },
          }),
          textblockTypeInputRule({
            find: /^======\s$/,
            type: this.editor.schema.nodes.heading,
            getAttributes: {
              level: 5,
            },
          }),
        );
      }

      return rules;
    },
  });

import { useCallback } from 'react';

import { UPDATE_LOCK_RELEASE_MS } from '../constants/editor';
import { AsciiDocTipTapConverter } from '../converters/AsciiDocTipTapConverter';
import type { AsciiDocIncludeResolver } from '../types/asciidoc';
import type { ExtendedEditor } from '../types/editor';
import { createLogger } from '../utils/logger';
import { isValidUrl } from '../utils/security';

const logger = createLogger('useAsdocInsertion');

interface UseAsdocInsertionOptions {
  editor: ExtendedEditor | null;
  onImageSourceSelect?: (file: File) => string | Promise<string>;
  publicImagePathPrefix?: string;
  includeMap?: Record<string, string>;
  includeResolver?: AsciiDocIncludeResolver;
  asciidocAttributes?: Record<string, string | number | boolean | null | undefined>;
  preserveUnresolvedDirectives?: boolean;
  maxIncludeDepth?: number;
  setIsUpdating: (value: boolean) => void;
}

export const useAsdocInsertion = ({
  editor,
  publicImagePathPrefix,
  includeMap,
  includeResolver,
  asciidocAttributes,
  preserveUnresolvedDirectives,
  maxIncludeDepth,
  setIsUpdating,
}: UseAsdocInsertionOptions) => {
  const insertPlainText = useCallback(
    (text: string) => {
      if (!editor) {
        return;
      }

      const lines = text.split('\n');
      if (lines.length === 1) {
        // For single line, insert as plain text to keep it inline
        editor.commands.insertContent({ type: 'text', text: lines[0] });
        return;
      }

      const content = lines.map((line) => ({
        type: 'paragraph',
        content: line.length > 0 ? [{ type: 'text', text: line }] : [],
      }));
      editor.commands.insertContent(content);
    },
    [editor],
  );

  const handleInsertAsciiDoc = useCallback(
    async (asciidoc: string, cursorOffset?: number) => {
      if (!editor) return;

      logger.debug(`🎨 Inserting AsciiDoc: "${asciidoc}"`);

      const { from, to } = editor.state.selection;
      const selectedText = editor.state.doc.textBetween(from, to, ' ').trim();

      if (asciidoc === '****') {
        editor.chain().toggleBold().focus(undefined, { scrollIntoView: false }).run();
        return;
      }

      if (asciidoc === '**') {
        editor.chain().toggleItalic().focus(undefined, { scrollIntoView: false }).run();
        return;
      }

      if (asciidoc === '~~~~') {
        editor.chain().toggleStrike().focus(undefined, { scrollIntoView: false }).run();
        return;
      }

      if (asciidoc === '``') {
        editor.chain().toggleCode().focus(undefined, { scrollIntoView: false }).run();
        return;
      }

      if (asciidoc.match(/^={2,6}\s$/)) {
        const level = (asciidoc.trim().length - 1) as 1 | 2 | 3 | 4 | 5;
        logger.debug(`🎯 Heading: level=${level}, selectedText="${selectedText}"`);
        if (selectedText) {
          const result = editor
            .chain()
            .deleteRange({ from, to })
            .insertContent({
              type: 'heading',
              attrs: { level },
              content: [{ type: 'text', text: selectedText }],
            })
            .focus(undefined, { scrollIntoView: false })
            .run();
          logger.debug(`✅ Heading insertion result: ${result}`);
        } else {
          const result = editor
            .chain()
            .setHeading({ level })
            .focus(undefined, { scrollIntoView: false })
            .run();
          logger.debug(`✅ Set heading result: ${result}`);
        }
        return;
      }

      if (asciidoc === '* ') {
        logger.debug(`🎯 Bullet list: selectedText="${selectedText}"`);
        if (selectedText) {
          const result = editor
            .chain()
            .deleteRange({ from, to })
            .insertContent({
              type: 'bulletList',
              content: [
                {
                  type: 'listItem',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: selectedText }] }],
                },
              ],
            })
            .focus(undefined, { scrollIntoView: false })
            .run();
          logger.debug(`✅ Bullet list insertion result: ${result}`);
        } else {
          const result = editor
            .chain()
            .toggleBulletList()
            .focus(undefined, { scrollIntoView: false })
            .run();
          logger.debug(`✅ Toggle bullet list result: ${result}`);
        }
        return;
      }

      if (asciidoc.match(/^\.\s$/)) {
        if (selectedText) {
          editor
            .chain()
            .deleteRange({ from, to })
            .insertContent({
              type: 'orderedList',
              content: [
                {
                  type: 'listItem',
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: selectedText }] }],
                },
              ],
            })
            .focus(undefined, { scrollIntoView: false })
            .run();
        } else {
          editor.chain().toggleOrderedList().focus(undefined, { scrollIntoView: false }).run();
        }
        return;
      }

      if (asciidoc === '____\n\n____') {
        if (selectedText) {
          editor
            .chain()
            .deleteRange({ from, to })
            .insertContent({
              type: 'blockquote',
              content: [{ type: 'paragraph', content: [{ type: 'text', text: selectedText }] }],
            })
            .focus(undefined, { scrollIntoView: false })
            .run();
        } else {
          editor.chain().toggleBlockquote().focus(undefined, { scrollIntoView: false }).run();
        }
        return;
      }

      if (asciidoc === '[source]\n----\n\n----') {
        if (selectedText) {
          editor
            .chain()
            .deleteRange({ from, to })
            .insertContent({
              type: 'codeBlock',
              content: [{ type: 'text', text: selectedText }],
            })
            .focus(undefined, { scrollIntoView: false })
            .run();
        } else {
          editor.chain().toggleCodeBlock().focus(undefined, { scrollIntoView: false }).run();
        }
        return;
      }

      let insertText = asciidoc;

      if (
        selectedText &&
        !asciidoc.match(
          /^(\[source|={2,6}\s|\* |\.\s|____|\|===|\[(NOTE|TIP|IMPORTANT|WARNING|CAUTION)]|(?:NOTE|TIP|IMPORTANT|WARNING|CAUTION):)/,
        )
      ) {
        insertText = asciidoc;
      }

      logger.debug(`📝 Final insert text: "${insertText}"`);

      try {
        // Capture initial positions before async operations
        const insertFrom = from;
        const insertTo = to;

        logger.debug('🔍 Checking formatting for text:', insertText);

        const formatChecks = {
          bold: insertText.includes('**'),
          italic: insertText.includes('*') && !insertText.includes('**'),
          strikethrough: insertText.includes('[line-through]#') && insertText.includes('#'),
          code: insertText.includes('+'),
          blockquote: insertText.includes('____'),
          bulletList: insertText.startsWith('* '),
          orderedList: /^\.\s/.test(insertText),
          link: /link:[^\[]+\[[^\]]+]/.test(insertText),
          image: /image::[^\[]+\[[^\]]*]/.test(insertText),
          table: insertText.includes('|==='),
          heading: insertText.startsWith('=='),
          admonition:
            /^(NOTE|TIP|IMPORTANT|WARNING|CAUTION):\s/m.test(insertText) ||
            /^\[(NOTE|TIP|IMPORTANT|WARNING|CAUTION)]$/m.test(insertText),
        };

        logger.debug('🔍 Format checks:', formatChecks);

        const hasFormatting =
          formatChecks.bold ||
          formatChecks.italic ||
          formatChecks.strikethrough ||
          formatChecks.code ||
          formatChecks.blockquote ||
          formatChecks.bulletList ||
          formatChecks.orderedList ||
          formatChecks.link ||
          formatChecks.image ||
          formatChecks.table ||
          formatChecks.heading ||
          formatChecks.admonition;

        logger.debug('🔍 Has formatting:', hasFormatting);

        if (hasFormatting) {
          logger.debug(`🔄 Converting to JSON for formatting: "${insertText}"`);

          setIsUpdating(true);

          const originalPreventUpdate = editor.__preventUpdate;
          editor.__preventUpdate = true;

          try {
            if (/link:[^\[]+\[[^\]]+]/.test(insertText)) {
              const linkMatch = insertText.match(/link:([^\[]+)\[([^\]]+)]/);
              if (linkMatch) {
                const linkUrl = linkMatch[1];
                // Relaxed: we now allow domains without protocols, normalization will handle it
                if (linkUrl && !isValidUrl(linkUrl)) {
                  logger.warn('⚠️ Invalid URL detected, treating as plain text:', linkUrl);
                  insertPlainText(insertText);
                  return;
                }
                logger.debug('✅ Valid or domain-like URL detected, proceeding with link creation');
              }
            }

            const asciidocJson = await AsciiDocTipTapConverter.asciidocToTipTapJson(insertText, {
              publicImagePathPrefix,
              includeMap,
              includeResolver,
              attributes: asciidocAttributes,
              preserveUnresolvedDirectives,
              maxIncludeDepth,
            });
            logger.debug('📄 Converted JSON - nodes:', asciidocJson?.content?.length || 0);

            if (asciidocJson.content && asciidocJson.content.length > 0) {
              logger.debug('📄 Inserting content - nodes:', asciidocJson.content.length);

              let contentToInsert = asciidocJson.content;

              // If it's a single paragraph, unwrap it to insert its inline content
              // This ensures links are inserted inline instead of creating a new paragraph
              if (
                asciidocJson.content.length === 1 &&
                asciidocJson.content[0].type === 'paragraph' &&
                asciidocJson.content[0].content
              ) {
                logger.debug('📄 Unwrapping single paragraph for inline insertion');
                contentToInsert = asciidocJson.content[0].content;
              }

              // Use atomic replacement with captured positions
              const insertSuccess = editor
                .chain()
                .focus()
                .insertContentAt({ from: insertFrom, to: insertTo }, contentToInsert)
                .run();

              logger.debug('📄 Atomic JSON insert success:', insertSuccess);

              if (!insertSuccess) {
                const normalized = AsciiDocTipTapConverter.tipTapJsonToAsciiDoc(asciidocJson);
                insertPlainText(normalized);
              }

              logger.info('✅ Content inserted successfully');
            } else {
              logger.warn('⚠️ JSON conversion failed, inserting as plain text');
              insertPlainText(insertText);
            }
          } finally {
            setTimeout(() => {
              editor.__preventUpdate = originalPreventUpdate;
              setIsUpdating(false);
              logger.debug('✅ AsciiDoc insert update locks released');
            }, UPDATE_LOCK_RELEASE_MS);
          }
        } else {
          // Plain text case: still use atomic replacement if there's a selection
          if (insertFrom !== insertTo) {
            editor
              .chain()
              .focus()
              .insertContentAt({ from: insertFrom, to: insertTo }, insertText)
              .run();
          } else {
            insertPlainText(insertText);
          }

          if (cursorOffset !== undefined && cursorOffset > 0) {
            const currentPos = editor.state.selection.from;
            const newPos = currentPos - (insertText.length - cursorOffset);
            editor.commands.setTextSelection(newPos);
          }
        }

        editor.commands.focus();
      } catch (error) {
        logger.error('❌ Error inserting AsciiDoc:', error);
        insertPlainText(insertText);
        editor.commands.focus();
      }
    },
    [
      editor,
      insertPlainText,
      publicImagePathPrefix,
      includeMap,
      includeResolver,
      asciidocAttributes,
      preserveUnresolvedDirectives,
      maxIncludeDepth,
      setIsUpdating,
    ],
  );

  return { handleInsertAsciiDoc };
};

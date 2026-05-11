import { Extension } from '@tiptap/core';
import { Plugin, PluginKey } from 'prosemirror-state';

import { LARGE_TEXT_THRESHOLD, PASTE_DEBOUNCE_MS } from '../constants/editor';
import type { AsciiDocToTipTapOptions } from '../types/asciidoc';
import type { ExtendedEditor } from '../types/editor';
import { createLogger } from '../utils/logger';
import { handleAsciiDocPaste } from '../utils/pasteHandler';

const logger = createLogger('AsciiDocPasteExtension');

const ASCIIDOC_PATTERN =
  /^(={2,6})\s|^\[source(?:,[^\]]+)?]|^----$|^____$|^'''$|^image::|^\*+\s|^\.+\s|^\|===|^\[(?:%header|.*cols\s*=|.*options\s*=|.*opts\s*=).*\]$|^\[(NOTE|TIP|IMPORTANT|WARNING|CAUTION)]$|^(NOTE|TIP|IMPORTANT|WARNING|CAUTION):\s|^(include::|ifdef::|ifndef::|ifeval::|endif::|toc::)/m;

export const createAsciiDocPasteExtension = (
  setIsProcessing: (processing: boolean) => void,
  setProcessingProgress: (progress: { processed: number; total: number }) => void,
  onPasteComplete?: () => void,
  options?: AsciiDocToTipTapOptions,
) => {
  let pasteCount = 0;
  let lastPasteTime = 0;

  return Extension.create({
    name: 'asciidocPaste',

    addProseMirrorPlugins() {
      return [
        new Plugin({
          key: new PluginKey('asciidocPaste'),
          props: {
            handlePaste: (_view, event, _slice) => {
              const now = Date.now();
              pasteCount += 1;

              if (pasteCount > 2 && now - lastPasteTime < PASTE_DEBOUNCE_MS) {
                logger.error('🚨 RAPID PASTE DETECTED - Ignoring to prevent infinite loop');
                return false;
              }

              const possibleEditor = this.editor as ExtendedEditor | null | undefined;
              if (possibleEditor?.__isProcessing) {
                return false;
              }

              lastPasteTime = now;

              const clipboardData = event.clipboardData;
              if (!clipboardData) {
                return false;
              }

              const plainText = clipboardData.getData('text/plain');
              if (!plainText || plainText.trim().length === 0) {
                return false;
              }

              if (!ASCIIDOC_PATTERN.test(plainText)) {
                return false;
              }

              const editor = this.editor as ExtendedEditor | null | undefined;
              if (!editor) {
                return false;
              }

              handleAsciiDocPaste({
                editor,
                plainText,
                logger,
                setIsProcessing,
                setProcessingProgress,
                largeTextThreshold: LARGE_TEXT_THRESHOLD,
                converterOptions: options,
              })
                .then(() => {
                  onPasteComplete?.();
                })
                .catch((error) => {
                  logger.error('🚨 AsciiDoc paste processing error:', error);
                  editor.__isProcessing = false;
                  setIsProcessing(false);
                });

              return true;
            },
          },
        }),
      ];
    },
  });
};

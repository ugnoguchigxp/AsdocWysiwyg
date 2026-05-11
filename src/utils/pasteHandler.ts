import { AsciiDocTipTapConverter } from '../converters/AsciiDocTipTapConverter';
import type { AsciiDocToTipTapOptions } from '../types/asciidoc';
import type { ExtendedEditor } from '../types/editor';
import type { ILogger } from './logger';

type SetProcessing = (processing: boolean) => void;

type SetProgress = (progress: { processed: number; total: number }) => void;

const insertPlainText = (editor: ExtendedEditor, text: string) => {
  const lines = text.split('\n');
  const content = lines.map((line) => ({
    type: 'paragraph',
    content: line.length > 0 ? [{ type: 'text', text: line }] : [],
  }));
  editor.commands.insertContent(content);
};

interface HandleAsciiDocPasteParams {
  editor: ExtendedEditor;
  plainText: string;
  logger: ILogger;
  setIsProcessing: SetProcessing;
  setProcessingProgress: SetProgress;
  largeTextThreshold: number;
  converterOptions?: AsciiDocToTipTapOptions;
}

export const handleAsciiDocPaste = async ({
  editor,
  plainText,
  logger,
  setIsProcessing,
  setProcessingProgress,
  largeTextThreshold,
  converterOptions,
}: HandleAsciiDocPasteParams): Promise<void> => {
  editor.commands.deleteSelection();
  const startPos = editor.state.selection.from;

  insertPlainText(editor, plainText);
  const endPos = editor.state.selection.from;

  if (plainText.length >= largeTextThreshold) {
    logger.info('📋 Large text detected - keeping as plain text to prevent performance issues');
    return;
  }

  editor.__isProcessing = true;
  setIsProcessing(true);
  setProcessingProgress({ processed: 0, total: plainText.split('\n').length });

  try {
    if (endPos > startPos) {
      editor.commands.deleteRange({ from: startPos, to: endPos });
      editor.commands.setTextSelection(startPos);

      const json = await AsciiDocTipTapConverter.asciidocToTipTapJson(plainText, converterOptions);
      if (json.content && json.content.length > 0) {
        editor.commands.insertContent(json.content);
        setProcessingProgress({
          processed: plainText.split('\n').length,
          total: plainText.split('\n').length,
        });
      } else {
        insertPlainText(editor, plainText);
      }
    } else {
      logger.warn('⚠️ Nothing inserted or invalid range detected');
    }
  } catch (error) {
    logger.warn('⚠️ AsciiDoc paste conversion failed, keeping plain text:', error);
    editor.commands.setTextSelection(startPos);
    insertPlainText(editor, plainText);
  } finally {
    editor.__isProcessing = false;
    setIsProcessing(false);
  }
};

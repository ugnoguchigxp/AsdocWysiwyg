import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AsciiDocTipTapConverter } from '../../src/converters/AsciiDocTipTapConverter';
import type { ExtendedEditor } from '../../src/types/editor';
import type { ILogger } from '../../src/utils/logger';
import { handleAsciiDocPaste } from '../../src/utils/pasteHandler';

vi.mock('../../src/converters/AsciiDocTipTapConverter', () => ({
  AsciiDocTipTapConverter: {
    asciidocToTipTapJson: vi.fn(),
  },
}));

describe('pasteHandler', () => {
  let mockEditor: {
    commands: {
      deleteSelection: ReturnType<typeof vi.fn>;
      insertContent: ReturnType<typeof vi.fn>;
      deleteRange: ReturnType<typeof vi.fn>;
      setTextSelection: ReturnType<typeof vi.fn>;
    };
    state: {
      selection: {
        from: number;
      };
    };
    __isProcessing: boolean;
  };
  let mockLogger: {
    info: ReturnType<typeof vi.fn>;
    warn: ReturnType<typeof vi.fn>;
  };
  let setIsProcessing: ReturnType<typeof vi.fn>;
  let setProcessingProgress: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    mockEditor = {
      commands: {
        deleteSelection: vi.fn(),
        insertContent: vi.fn(),
        deleteRange: vi.fn(),
        setTextSelection: vi.fn(),
      },
      state: {
        selection: {
          from: 100,
        },
      },
      __isProcessing: false,
    };

    mockLogger = {
      info: vi.fn(),
      warn: vi.fn(),
    };

    setIsProcessing = vi.fn();
    setProcessingProgress = vi.fn();

    vi.clearAllMocks();
  });

  describe('handleAsciiDocPaste', () => {
    it('should insert plain text immediately', async () => {
      const plainText = 'Hello World';
      await handleAsciiDocPaste({
        editor: mockEditor as unknown as ExtendedEditor,
        plainText,
        logger: mockLogger as unknown as ILogger,
        setIsProcessing,
        setProcessingProgress,
        largeTextThreshold: 1000,
      });

      expect(mockEditor.commands.deleteSelection).toHaveBeenCalled();
      expect(mockEditor.commands.insertContent).toHaveBeenCalledWith([
        {
          type: 'paragraph',
          content: [{ type: 'text', text: plainText }],
        },
      ]);
    });

    it('should skip processing if text is too large', async () => {
      const plainText = 'Large Text'.repeat(100);
      await handleAsciiDocPaste({
        editor: mockEditor as unknown as ExtendedEditor,
        plainText,
        logger: mockLogger as unknown as ILogger,
        setIsProcessing,
        setProcessingProgress,
        largeTextThreshold: 10, // Small threshold to trigger skip
      });

      expect(mockLogger.info).toHaveBeenCalledWith(expect.stringContaining('Large text detected'));
      expect(AsciiDocTipTapConverter.asciidocToTipTapJson).not.toHaveBeenCalled();
    });

    it('should process asciidoc if text is within threshold', async () => {
      const plainText = '== Heading';

      // Simulate selection moving forward after insert
      const initialFrom = 100;
      mockEditor.state.selection.from = initialFrom;

      mockEditor.commands.insertContent.mockImplementation(() => {
        mockEditor.state.selection.from = initialFrom + plainText.length;
      });

      vi.mocked(AsciiDocTipTapConverter.asciidocToTipTapJson).mockResolvedValueOnce({
        type: 'doc',
        content: [{ type: 'heading', attrs: { level: 1 }, content: [] }],
      });

      await handleAsciiDocPaste({
        editor: mockEditor as unknown as ExtendedEditor,
        plainText,
        logger: mockLogger as unknown as ILogger,
        setIsProcessing,
        setProcessingProgress,
        largeTextThreshold: 1000,
      });

      expect(setIsProcessing).toHaveBeenCalledWith(true);
      // Verify safe range deleting extracted start/end
      expect(mockEditor.commands.deleteRange).toHaveBeenCalledWith({
        from: initialFrom,
        to: initialFrom + plainText.length,
      });
      expect(AsciiDocTipTapConverter.asciidocToTipTapJson).toHaveBeenCalledWith(
        plainText,
        undefined,
      );
      expect(mockEditor.commands.insertContent).toHaveBeenLastCalledWith([
        { type: 'heading', attrs: { level: 1 }, content: [] },
      ]);
      expect(setIsProcessing).toHaveBeenCalledWith(false);
    });

    it('should NOT process if nothing was inserted (invalid range)', async () => {
      const plainText = '== Heading';

      // Simulate NO selection movement (insert failed or empty)
      const initialFrom = 100;
      mockEditor.state.selection.from = initialFrom;

      mockEditor.commands.insertContent.mockImplementation(() => {
        // selection.from stays 100
      });

      await handleAsciiDocPaste({
        editor: mockEditor as unknown as ExtendedEditor,
        plainText,
        logger: mockLogger as unknown as ILogger,
        setIsProcessing,
        setProcessingProgress,
        largeTextThreshold: 1000,
      });

      expect(setIsProcessing).toHaveBeenCalledWith(true);
      expect(mockLogger.warn).toHaveBeenCalledWith(expect.stringContaining('Nothing inserted'));
      expect(mockEditor.commands.deleteRange).not.toHaveBeenCalled();
      expect(AsciiDocTipTapConverter.asciidocToTipTapJson).not.toHaveBeenCalled();
      expect(setIsProcessing).toHaveBeenCalledWith(false);
    });

    it('should handle errors during processing', async () => {
      const plainText = '== Heading';
      const error = new Error('Processing failed');

      // Simulate valid insert
      const initialFrom = 100;
      mockEditor.state.selection.from = initialFrom;
      mockEditor.commands.insertContent.mockImplementation(() => {
        mockEditor.state.selection.from = initialFrom + plainText.length;
      });

      vi.mocked(AsciiDocTipTapConverter.asciidocToTipTapJson).mockRejectedValueOnce(error);

      await handleAsciiDocPaste({
        editor: mockEditor as unknown as ExtendedEditor,
        plainText,
        logger: mockLogger as unknown as ILogger,
        setIsProcessing,
        setProcessingProgress,
        largeTextThreshold: 1000,
      });

      expect(mockLogger.warn).toHaveBeenCalledWith(
        expect.stringContaining('AsciiDoc paste conversion failed'),
        error,
      );
      expect(mockEditor.commands.setTextSelection).toHaveBeenCalledWith(initialFrom);
      expect(mockEditor.commands.insertContent).toHaveBeenCalledTimes(2);
    });
  });
});

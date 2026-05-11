import type { Slice } from 'prosemirror-model';
import type { EditorView } from 'prosemirror-view';
import { type Mock, beforeEach, describe, expect, it, vi } from 'vitest';
import { handleAsciiDocPaste } from '../utils/pasteHandler';
import { createAsciiDocPasteExtension } from './AsciiDocPasteExtension';

vi.mock('../utils/pasteHandler', () => ({
  handleAsciiDocPaste: vi.fn(() => Promise.resolve()),
}));

describe('AsciiDocPasteExtension', () => {
  let setIsProcessing: Mock;
  let setProcessingProgress: Mock;
  let onPasteComplete: Mock;

  beforeEach(() => {
    setIsProcessing = vi.fn();
    setProcessingProgress = vi.fn();
    onPasteComplete = vi.fn();
    vi.clearAllMocks();
  });

  it('should create an extension with correct name', () => {
    const extension = createAsciiDocPasteExtension(setIsProcessing, setProcessingProgress);
    expect(extension.name).toBe('asciidocPaste');
  });

  it('should have prosemirror plugin', () => {
    const extension = createAsciiDocPasteExtension(setIsProcessing, setProcessingProgress);
    const plugins = extension.config.addProseMirrorPlugins?.call({ editor: {} });
    expect(plugins?.length).toBe(1);
  });

  it('should handle paste when text matches AsciiDoc pattern', async () => {
    const extension = createAsciiDocPasteExtension(
      setIsProcessing,
      setProcessingProgress,
      onPasteComplete,
    );
    const plugins = extension.config.addProseMirrorPlugins?.call({ editor: { type: 'editor' } });
    const plugin = plugins?.[0];
    const handlePaste = plugin?.props.handlePaste;

    const event = {
      clipboardData: {
        getData: vi.fn((type) => {
          if (type === 'text/plain') return '== Heading';
          return '';
        }),
      },
    };

    const result = handlePaste?.(
      {} as unknown as EditorView,
      event as unknown as ClipboardEvent,
      {} as unknown as Slice,
    );
    expect(result).toBe(true);
    expect(handleAsciiDocPaste).toHaveBeenCalled();

    // Wait for promise
    await vi.waitFor(() => {
      if (onPasteComplete.mock.calls.length === 0) throw new Error('not called');
    });
    expect(onPasteComplete).toHaveBeenCalled();
  });

  it('should ignore paste when text does not match AsciiDoc pattern', () => {
    const extension = createAsciiDocPasteExtension(setIsProcessing, setProcessingProgress);
    const plugins = extension.config.addProseMirrorPlugins?.call({ editor: { type: 'editor' } });
    const plugin = plugins?.[0];
    const handlePaste = plugin?.props.handlePaste;

    const event = {
      clipboardData: {
        getData: vi.fn((type) => {
          if (type === 'text/plain') return 'Just plain text';
          return '';
        }),
      },
    };

    const result = handlePaste?.(
      {} as unknown as EditorView,
      event as unknown as ClipboardEvent,
      {} as unknown as Slice,
    );
    expect(result).toBe(false);
    expect(handleAsciiDocPaste).not.toHaveBeenCalled();
  });

  it('should ignore paste when editor is already processing', () => {
    const extension = createAsciiDocPasteExtension(setIsProcessing, setProcessingProgress);
    const plugins = extension.config.addProseMirrorPlugins?.call({
      editor: { __isProcessing: true },
    });
    const plugin = plugins?.[0];
    const handlePaste = plugin?.props.handlePaste;

    const event = {
      clipboardData: {
        getData: vi.fn(() => '== Heading'),
      },
    };

    const result = handlePaste?.(
      {} as unknown as EditorView,
      event as unknown as ClipboardEvent,
      {} as unknown as Slice,
    );
    expect(result).toBe(false);
    expect(handleAsciiDocPaste).not.toHaveBeenCalled();
  });

  it('should detect rapid paste and ignore it', () => {
    const extension = createAsciiDocPasteExtension(setIsProcessing, setProcessingProgress);
    const plugins = extension.config.addProseMirrorPlugins?.call({ editor: {} });
    const plugin = plugins?.[0];
    const handlePaste = plugin?.props.handlePaste;

    const event = {
      clipboardData: {
        getData: vi.fn(() => '== Heading'),
      },
    };

    const mockView = {} as unknown as EditorView;
    const mockEvent = event as unknown as ClipboardEvent;
    const mockSlice = {} as unknown as Slice;

    // 1st paste
    handlePaste?.(mockView, mockEvent, mockSlice);
    // 2nd paste
    handlePaste?.(mockView, mockEvent, mockSlice);
    // 3rd paste
    handlePaste?.(mockView, mockEvent, mockSlice);
    // 4th paste (rapid)
    const result = handlePaste?.(mockView, mockEvent, mockSlice);

    expect(result).toBe(false);
  });
});

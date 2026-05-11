import { act, renderHook } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { useAsdocInsertion } from '../../src/hooks/useAsdocInsertion';
import type { ExtendedEditor } from '../../src/types/editor';

vi.mock('../../src/utils/logger', () => ({
  createLogger: () => ({
    debug: vi.fn(),
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
  }),
}));

vi.mock('../../src/converters/AsciiDocTipTapConverter', () => ({
  AsciiDocTipTapConverter: {
    asciidocToTipTapJson: vi.fn(),
    tipTapJsonToAsciiDoc: vi.fn(),
  },
}));

vi.mock('../../src/utils/security', () => ({
  isValidUrl: vi.fn(),
}));

const buildEditor = (selectedText: string) => {
  const chain = {
    toggleBold: vi.fn().mockReturnThis(),
    toggleItalic: vi.fn().mockReturnThis(),
    toggleStrike: vi.fn().mockReturnThis(),
    toggleCode: vi.fn().mockReturnThis(),
    setHeading: vi.fn().mockReturnThis(),
    toggleBulletList: vi.fn().mockReturnThis(),
    toggleOrderedList: vi.fn().mockReturnThis(),
    toggleBlockquote: vi.fn().mockReturnThis(),
    toggleCodeBlock: vi.fn().mockReturnThis(),
    deleteRange: vi.fn().mockReturnThis(),
    insertContent: vi.fn().mockReturnThis(),
    insertContentAt: vi.fn().mockReturnThis(),
    focus: vi.fn().mockReturnThis(),
    run: vi.fn().mockReturnValue(true),
  };

  const editor = {
    chain: () => chain,
    state: {
      selection: { from: 1, to: 5 },
      doc: {
        textBetween: vi.fn().mockReturnValue(selectedText),
      },
    },
    commands: {
      insertContent: vi.fn().mockReturnValue(true),
      deleteRange: vi.fn(),
      setTextSelection: vi.fn(),
      focus: vi.fn(),
    },
    getJSON: vi.fn().mockReturnValue({ type: 'doc', content: [] }),
    __preventUpdate: false,
  } as unknown as ExtendedEditor;

  return { editor, chain };
};

describe('useAsdocInsertion', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('toggles bold for "****"', async () => {
    const { editor, chain } = buildEditor('');
    const setIsUpdating = vi.fn();

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('****');
    });

    expect(chain.toggleBold).toHaveBeenCalled();
    expect(chain.run).toHaveBeenCalled();
  });

  it('inserts heading with selected text', async () => {
    const { editor, chain } = buildEditor('Selected');
    const setIsUpdating = vi.fn();

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('== ');
    });

    expect(chain.deleteRange).toHaveBeenCalledWith({ from: 1, to: 5 });
    expect(chain.insertContent).toHaveBeenCalled();
    expect(chain.setHeading).not.toHaveBeenCalled();
  });

  it('toggles bullet list when no selection', async () => {
    const { editor, chain } = buildEditor('');
    const setIsUpdating = vi.fn();

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('* ');
    });

    expect(chain.toggleBulletList).toHaveBeenCalled();
  });

  it('inserts bullet list when selection exists', async () => {
    const { editor, chain } = buildEditor('Selected');
    const setIsUpdating = vi.fn();

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('* ');
    });

    expect(chain.deleteRange).toHaveBeenCalledWith({ from: 1, to: 5 });
    expect(chain.insertContent).toHaveBeenCalled();
  });

  it('inserts code block when selection exists', async () => {
    const { editor, chain } = buildEditor('Code');
    const setIsUpdating = vi.fn();

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('[source]\n----\n\n----');
    });

    expect(chain.insertContent).toHaveBeenCalledWith({
      type: 'codeBlock',
      content: [{ type: 'text', text: 'Code' }],
    });
  });

  it('toggles inline code for "``"', async () => {
    const { editor, chain } = buildEditor('');
    const setIsUpdating = vi.fn();

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('``');
    });

    expect(chain.toggleCode).toHaveBeenCalled();
  });

  it('treats invalid links as plain text', async () => {
    const { AsciiDocTipTapConverter } = await import(
      '../../src/converters/AsciiDocTipTapConverter'
    );
    const { isValidUrl } = await import('../../src/utils/security');
    const { editor } = buildEditor('');
    const setIsUpdating = vi.fn();

    vi.mocked(isValidUrl).mockReturnValue(false);

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    vi.useFakeTimers();
    await act(async () => {
      await result.current.handleInsertAsciiDoc('link:invalid-url[text]');
    });
    vi.runAllTimers();
    vi.useRealTimers();

    expect(AsciiDocTipTapConverter.asciidocToTipTapJson).not.toHaveBeenCalled();
    expect(editor.commands.insertContent).toHaveBeenCalled();
  });

  it('converts formatted asciidoc and inserts JSON', async () => {
    const { AsciiDocTipTapConverter } = await import(
      '../../src/converters/AsciiDocTipTapConverter'
    );
    const { editor, chain } = buildEditor('');
    const setIsUpdating = vi.fn();

    vi.mocked(AsciiDocTipTapConverter.asciidocToTipTapJson).mockResolvedValue({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    });

    vi.useFakeTimers();
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('* item');
    });
    vi.runAllTimers();
    vi.useRealTimers();

    expect(AsciiDocTipTapConverter.asciidocToTipTapJson).toHaveBeenCalled();
    expect(chain.insertContentAt).toHaveBeenCalledWith(expect.anything(), [{ type: 'paragraph' }]);
    expect(setIsUpdating).toHaveBeenCalledWith(true);
  });

  it('falls back to plain text when JSON insert fails', async () => {
    const { AsciiDocTipTapConverter } = await import(
      '../../src/converters/AsciiDocTipTapConverter'
    );
    const { editor, chain } = buildEditor('');
    const setIsUpdating = vi.fn();

    chain.run = vi.fn().mockReturnValueOnce(false).mockReturnValueOnce(true);
    vi.mocked(AsciiDocTipTapConverter.asciidocToTipTapJson).mockResolvedValue({
      type: 'doc',
      content: [{ type: 'paragraph' }],
    });
    vi.mocked(AsciiDocTipTapConverter.tipTapJsonToAsciiDoc).mockReturnValue('fallback');

    vi.useFakeTimers();
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('* item');
    });
    vi.runAllTimers();
    vi.useRealTimers();

    expect(chain.insertContentAt).toHaveBeenCalled();
    expect(editor.commands.insertContent).toHaveBeenCalled();
    expect(AsciiDocTipTapConverter.tipTapJsonToAsciiDoc).toHaveBeenCalled();
  });

  it('adjusts cursor when cursorOffset is provided', async () => {
    const { editor } = buildEditor('');
    const setIsUpdating = vi.fn();

    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('plain text', 3);
    });

    expect(editor.commands.setTextSelection).toHaveBeenCalled();
    expect(editor.commands.focus).toHaveBeenCalled();
  });

  it('toggles italic for "**"', async () => {
    const { editor, chain } = buildEditor('');
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating: vi.fn() }));
    await act(async () => {
      await result.current.handleInsertAsciiDoc('**');
    });
    expect(chain.toggleItalic).toHaveBeenCalled();
  });

  it('toggles strike for "~~~~"', async () => {
    const { editor, chain } = buildEditor('');
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating: vi.fn() }));
    await act(async () => {
      await result.current.handleInsertAsciiDoc('~~~~');
    });
    expect(chain.toggleStrike).toHaveBeenCalled();
  });

  it('toggles ordered list for ". "', async () => {
    const { editor, chain } = buildEditor('');
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating: vi.fn() }));
    await act(async () => {
      await result.current.handleInsertAsciiDoc('. ');
    });
    expect(chain.toggleOrderedList).toHaveBeenCalled();
  });

  it('toggles blockquote for "____\n\n____"', async () => {
    const { editor, chain } = buildEditor('');
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating: vi.fn() }));
    await act(async () => {
      await result.current.handleInsertAsciiDoc('____\n\n____');
    });
    expect(chain.toggleBlockquote).toHaveBeenCalled();
  });

  it('toggles code block for "[source]\n----\n\n----"', async () => {
    const { editor, chain } = buildEditor('');
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating: vi.fn() }));
    await act(async () => {
      await result.current.handleInsertAsciiDoc('[source]\n----\n\n----');
    });
    expect(chain.toggleCodeBlock).toHaveBeenCalled();
  });

  it('handles error in handleInsertAsciiDoc', async () => {
    const { AsciiDocTipTapConverter } = await import(
      '../../src/converters/AsciiDocTipTapConverter'
    );
    const { editor } = buildEditor('');
    vi.mocked(AsciiDocTipTapConverter.asciidocToTipTapJson).mockRejectedValue(
      new Error('Test error'),
    );
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating: vi.fn() }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('* formatted');
    });

    expect(editor.commands.insertContent).toHaveBeenCalled();
    expect(editor.commands.focus).toHaveBeenCalled();
  });

  it('inserts multi-line plain text correctly', async () => {
    const { editor, chain } = buildEditor('');
    const { result } = renderHook(() => useAsdocInsertion({ editor, setIsUpdating: vi.fn() }));

    await act(async () => {
      await result.current.handleInsertAsciiDoc('line1\nline2');
    });

    expect(chain.insertContentAt).toHaveBeenCalledWith(expect.anything(), 'line1\nline2');
  });
});

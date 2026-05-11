import { act, fireEvent, render, screen } from '@testing-library/react';
import type React from 'react';
import { describe, expect, it, vi } from 'vitest';

const {
  mockUseAsdocEditor,
  mockHandleInsertAsciiDoc,
  mockNormalizeUrlOrNull,
  mockAsciiDocToTipTapJson,
  mockLogger,
} = vi.hoisted(() => ({
  mockUseAsdocEditor: vi.fn(),
  mockHandleInsertAsciiDoc: vi.fn(),
  mockNormalizeUrlOrNull: vi.fn(),
  mockAsciiDocToTipTapJson: vi.fn(),
  mockLogger: {
    info: vi.fn(),
    warn: vi.fn(),
    error: vi.fn(),
    debug: vi.fn(),
  },
}));

let lastLinkContextMenuProps: {
  onOpenLink?: (href: string) => void;
} = {};
let lastEditorChromeProps: {
  onDownloadAsAsciiDoc?: () => void;
  enableImage?: boolean;
  enableTable?: boolean;
  enableCodeBlock?: boolean;
  enableLink?: boolean;
} = {};

vi.mock('@tiptap/react', () => ({
  EditorContent: () => <div data-testid="editor-content" className="ProseMirror" />,
}));

vi.mock('../../src/hooks/useAsdocEditor', () => ({
  useAsdocEditor: (...args: unknown[]) => mockUseAsdocEditor(...args),
}));

vi.mock('../../src/hooks/useAsdocInsertion', () => ({
  useAsdocInsertion: () => ({
    handleInsertAsciiDoc: mockHandleInsertAsciiDoc,
  }),
}));

vi.mock('../../src/hooks/useTableToolbar', () => ({
  useTableToolbar: () => ({
    visible: false,
    position: { x: 0, y: 0 },
    tableElement: null,
    showToolbar: vi.fn(),
    hideToolbar: vi.fn(),
    checkTableSelection: vi.fn(),
  }),
}));

vi.mock('../../src/hooks/useEditorContextMenus', () => ({
  useEditorContextMenus: () => ({
    linkContextMenu: { visible: false, position: { x: 0, y: 0 }, linkData: null },
    tableContextMenu: { visible: false, position: { x: 0, y: 0 } },
    handleLinkContextMenu: vi.fn(),
    handleTableContextMenu: vi.fn(),
    handleCloseLinkContextMenu: vi.fn(),
    handleCloseTableContextMenu: vi.fn(),
  }),
}));

vi.mock('../../src/components/EditorChrome', () => ({
  EditorChrome: ({ children, ...props }: { children: React.ReactNode }) => {
    lastEditorChromeProps = props;
    return <div data-testid="editor-chrome">{children}</div>;
  },
}));

vi.mock('../../src/components/LinkContextMenu', () => ({
  LinkContextMenu: (props: { onOpenLink?: (href: string) => void }) => {
    lastLinkContextMenuProps = props;
    return null;
  },
}));

vi.mock('../../src/components/TableContextMenu', () => ({
  TableContextMenu: () => null,
}));

vi.mock('../../src/components/TableToolbar', () => ({
  TableToolbar: () => null,
}));

vi.mock('../../src/components/TableEdgeControls', () => ({
  TableEdgeControls: () => null,
}));

const mockDownloadAsAsciiDoc = vi.fn();

vi.mock('../../src/converters/JsonToAsciiDocConverter', () => ({
  default: {
    downloadAsAsciiDoc: (...args: unknown[]) => mockDownloadAsAsciiDoc(...args),
  },
}));

vi.mock('../../src/utils/security', () => ({
  normalizeUrlOrNull: (...args: unknown[]) => mockNormalizeUrlOrNull(...args),
}));

vi.mock('../../src/converters/AsciiDocTipTapConverter', () => ({
  AsciiDocTipTapConverter: {
    asciidocToTipTapJson: (...args: unknown[]) => mockAsciiDocToTipTapJson(...args),
  },
}));

vi.mock('../../src/utils/logger', () => ({
  createLogger: () => mockLogger,
}));

import { AsdocEditor } from '../../src/components/AsdocEditor';

const buildEditor = (overrides?: Partial<ReturnType<typeof buildEditorBase>>) => {
  const base = buildEditorBase();
  return { ...base, ...overrides };
};

const buildEditorBase = () => ({
  state: {
    selection: {
      to: 0,
    },
    doc: {
      descendants: vi.fn(),
      content: {
        size: 0,
      },
    },
    schema: {
      nodes: {
        image: {
          create: vi.fn().mockReturnValue({ nodeSize: 1 }),
        },
      },
    },
    tr: {
      insert: vi.fn().mockImplementation((_pos: number) => ({})),
      setNodeMarkup: vi
        .fn()
        .mockImplementation((_pos: number, _type: unknown, _attrs: unknown) => ({})),
    },
  },
  commands: {
    clearContent: vi.fn(),
    setContent: vi.fn(),
    focus: vi.fn(),
  },
  chain: () => ({
    focus: vi.fn().mockReturnThis(),
    setTextSelection: vi.fn().mockReturnThis(),
    run: vi.fn(),
  }),
  getJSON: vi.fn().mockReturnValue({ type: 'doc', content: [] }),
  isFocused: false,
  isEmpty: false,
  isEditable: true,
  setEditable: vi.fn(),
  view: {
    dispatch: vi.fn(),
    updateState: vi.fn(),
    state: {
      doc: {
        content: {
          size: 0,
        },
      },
    },
  },
});

describe('AsdocEditor behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockUseAsdocEditor.mockReset();
    lastLinkContextMenuProps = {};
    lastEditorChromeProps = {};
  });

  it('renders loading state when editor is unavailable', () => {
    mockUseAsdocEditor.mockReturnValue({ editor: null });
    render(<AsdocEditor value="" onChange={() => {}} />);
    expect(screen.getByText('asciidoc_editor.loading_editor')).toBeDefined();
  });

  it('clears content when value is empty and editor is not empty', async () => {
    const editor = buildEditor({ isEmpty: false });
    mockUseAsdocEditor.mockReturnValue({ editor });

    render(<AsdocEditor value="" onChange={() => {}} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(editor.commands.clearContent).toHaveBeenCalled();
  });

  it('skips conversion when editor is focused and editable', async () => {
    const editor = buildEditor({ isFocused: true });
    mockUseAsdocEditor.mockReturnValue({ editor });
    mockAsciiDocToTipTapJson.mockResolvedValueOnce({ type: 'doc', content: [] });

    render(<AsdocEditor value="text" onChange={() => {}} editable={true} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(mockAsciiDocToTipTapJson).not.toHaveBeenCalled();
    expect(editor.commands.setContent).not.toHaveBeenCalled();
  });

  it('converts asciidoc and sets content when conversion succeeds', async () => {
    const editor = buildEditor({ isFocused: false });
    mockUseAsdocEditor.mockReturnValue({ editor });
    mockAsciiDocToTipTapJson.mockResolvedValueOnce({ type: 'doc', content: [] });

    render(<AsdocEditor value="text" onChange={() => {}} />);

    await act(async () => {
      await Promise.resolve();
    });

    expect(mockAsciiDocToTipTapJson).toHaveBeenCalled();
    expect(editor.commands.setContent).toHaveBeenCalledWith({ type: 'doc', content: [] });
  });

  it('blocks invalid links in open handler', async () => {
    const editor = buildEditor();
    mockUseAsdocEditor.mockReturnValue({ editor });
    mockNormalizeUrlOrNull.mockReturnValueOnce(null);

    render(<AsdocEditor value="" onChange={() => {}} />);

    await act(async () => {
      lastLinkContextMenuProps.onOpenLink?.('javascript:alert(1)');
    });

    expect(mockLogger.warn).toHaveBeenCalled();
  });

  it('opens valid links in new window', async () => {
    const editor = buildEditor();
    mockUseAsdocEditor.mockReturnValue({ editor });
    mockNormalizeUrlOrNull.mockReturnValueOnce('https://example.com');
    const openSpy = vi.spyOn(window, 'open').mockImplementation(() => null);

    render(<AsdocEditor value="" onChange={() => {}} />);

    await act(async () => {
      lastLinkContextMenuProps.onOpenLink?.('https://example.com');
    });

    expect(openSpy).toHaveBeenCalledWith('https://example.com', '_blank', 'noopener,noreferrer');
    openSpy.mockRestore();
  });

  it('updates editor editable state on prop change', () => {
    const editor = buildEditor({ isEditable: true });
    mockUseAsdocEditor.mockReturnValue({ editor });

    const { rerender } = render(<AsdocEditor value="" onChange={() => {}} editable={true} />);
    rerender(<AsdocEditor value="" onChange={() => {}} editable={false} />);

    expect(editor.setEditable).toHaveBeenCalledWith(false);
    expect(editor.view.updateState).toHaveBeenCalled();
  });

  it('downloads asciidoc via handler', () => {
    const editor = buildEditor();
    mockUseAsdocEditor.mockReturnValue({ editor });

    render(<AsdocEditor value="" onChange={() => {}} showDownloadButton={true} />);

    lastEditorChromeProps.onDownloadAsAsciiDoc?.();
    expect(mockDownloadAsAsciiDoc).toHaveBeenCalled();
  });

  it('forwards public behavior props to the editor hook and toolbar chrome', () => {
    const editor = buildEditor();
    mockUseAsdocEditor.mockReturnValue({ editor });
    const onBlur = vi.fn();
    const onFocus = vi.fn();
    const extension = { name: 'hostExtension' };

    const { container } = render(
      <AsdocEditor
        value=""
        onChange={() => {}}
        className="host-editor"
        style={{ width: '420px' }}
        enableImage={false}
        enableTable={false}
        enableCodeBlock={false}
        enableLink={false}
        onBlur={onBlur}
        onFocus={onFocus}
        extensions={[extension]}
      />,
    );

    const hookProps = mockUseAsdocEditor.mock.calls[0][0];
    expect(hookProps).toMatchObject({
      enableImage: false,
      enableTable: false,
      enableCodeBlock: false,
      enableLink: false,
      onBlur,
      onFocus,
      extensions: [extension],
    });
    expect(lastEditorChromeProps).toMatchObject({
      enableImage: false,
      enableTable: false,
      enableCodeBlock: false,
      enableLink: false,
    });
    expect((container.querySelector('.host-editor') as HTMLElement).style.width).toBe('420px');
  });

  it('focuses editor when clicking outside ProseMirror', () => {
    const editor = buildEditor();
    editor.state.doc.content.size = 123;
    const chain = {
      focus: vi.fn().mockReturnThis(),
      setTextSelection: vi.fn().mockReturnThis(),
      run: vi.fn(),
    };
    editor.chain = vi.fn().mockReturnValue(chain);
    mockUseAsdocEditor.mockReturnValue({ editor });

    const { getByTestId } = render(<AsdocEditor value="" onChange={() => {}} />);
    const editorContent = getByTestId('editor-content');
    const wrapper = editorContent.parentElement as HTMLElement;

    const outside = document.createElement('div');
    document.body.appendChild(outside);

    act(() => {
      fireEvent.mouseDown(wrapper, { target: outside });
    });

    expect(chain.setTextSelection).toHaveBeenCalledWith(123);
    document.body.removeChild(outside);
  });

  it('keeps dropped image order by incrementing insert position', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const createObjectURLMock = vi
      .fn()
      .mockReturnValueOnce('blob:drop-1')
      .mockReturnValueOnce('blob:drop-2');

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLMock,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn(),
    });

    const insert = vi.fn().mockImplementation((_pos: number) => ({}));
    const editor = buildEditor({
      state: {
        selection: { to: 5 },
        doc: { descendants: vi.fn(), content: { size: 0 } },
        schema: {
          nodes: {
            image: {
              create: vi.fn().mockReturnValue({ nodeSize: 1 }),
            },
          },
        },
        tr: {
          insert,
          setNodeMarkup: vi.fn().mockImplementation(() => ({})),
        },
      },
    });

    mockUseAsdocEditor.mockReturnValue({ editor });

    render(<AsdocEditor value="" onChange={() => {}} editable={true} />);

    const editorContent = screen.getByTestId('editor-content');
    const wrapper = editorContent.parentElement as HTMLElement;

    const file1 = new File(['a'], 'a.png', { type: 'image/png' });
    const file2 = new File(['b'], 'b.png', { type: 'image/png' });

    await act(async () => {
      fireEvent.drop(wrapper, {
        dataTransfer: {
          files: [file1, file2],
          types: ['Files'],
        },
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(insert).toHaveBeenNthCalledWith(1, 5, expect.anything());
    expect(insert).toHaveBeenNthCalledWith(2, 6, expect.anything());
    expect(editor.view.dispatch).toHaveBeenCalledTimes(2);

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: originalCreateObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: originalRevokeObjectURL,
    });
  });

  it('does not insert dropped image files when image support is disabled', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const createObjectURLMock = vi.fn().mockReturnValue('blob:drop-disabled');

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: createObjectURLMock,
    });

    const insert = vi.fn().mockImplementation((_pos: number) => ({}));
    const editor = buildEditor({
      state: {
        selection: { to: 5 },
        doc: { descendants: vi.fn(), content: { size: 0 } },
        schema: {
          nodes: {
            image: {
              create: vi.fn().mockReturnValue({ nodeSize: 1 }),
            },
          },
        },
        tr: {
          insert,
          setNodeMarkup: vi.fn().mockImplementation(() => ({})),
        },
      },
    });

    mockUseAsdocEditor.mockReturnValue({ editor });

    render(<AsdocEditor value="" onChange={() => {}} editable={true} enableImage={false} />);

    const editorContent = screen.getByTestId('editor-content');
    const wrapper = editorContent.parentElement as HTMLElement;
    const file = new File(['a'], 'a.png', { type: 'image/png' });

    await act(async () => {
      fireEvent.drop(wrapper, {
        dataTransfer: {
          files: [file],
          types: ['Files'],
        },
      });
      await Promise.resolve();
    });

    expect(createObjectURLMock).not.toHaveBeenCalled();
    expect(insert).not.toHaveBeenCalled();
    expect(editor.view.dispatch).not.toHaveBeenCalled();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: originalCreateObjectURL,
    });
  });

  it('replaces placeholder image src using current document search after async upload', async () => {
    const originalCreateObjectURL = URL.createObjectURL;
    const originalRevokeObjectURL = URL.revokeObjectURL;
    const revokeObjectURLMock = vi.fn();

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: vi.fn().mockReturnValue('blob:placeholder-1'),
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: revokeObjectURLMock,
    });

    const insert = vi.fn().mockImplementation((_pos: number) => ({}));
    const setNodeMarkup = vi.fn().mockImplementation(() => ({}));
    const descendants = vi.fn((callback: (node: unknown, pos: number) => boolean | undefined) => {
      callback(
        {
          type: { name: 'image' },
          attrs: { src: 'blob:placeholder-1', alt: '' },
        },
        42,
      );
    });

    const editor = buildEditor({
      state: {
        selection: { to: 5 },
        doc: { descendants, content: { size: 0 } },
        schema: {
          nodes: {
            image: {
              create: vi.fn().mockReturnValue({ nodeSize: 1 }),
            },
          },
        },
        tr: { insert, setNodeMarkup },
      },
    });

    const onImageSourceSelect = vi.fn().mockResolvedValue('https://example.com/final.png');
    mockUseAsdocEditor.mockReturnValue({ editor });

    render(
      <AsdocEditor
        value=""
        onChange={() => {}}
        editable={true}
        onImageSourceSelect={onImageSourceSelect}
      />,
    );

    const editorContent = screen.getByTestId('editor-content');
    const wrapper = editorContent.parentElement as HTMLElement;
    const file = new File(['a'], 'a.png', { type: 'image/png' });

    await act(async () => {
      fireEvent.drop(wrapper, {
        dataTransfer: {
          files: [file],
          types: ['Files'],
        },
      });
      await Promise.resolve();
      await Promise.resolve();
    });

    expect(insert).toHaveBeenCalledWith(5, expect.anything());
    expect(setNodeMarkup).toHaveBeenCalledWith(
      42,
      undefined,
      expect.objectContaining({ src: 'https://example.com/final.png' }),
    );
    expect(revokeObjectURLMock).toHaveBeenCalledWith('blob:placeholder-1');

    Object.defineProperty(URL, 'createObjectURL', {
      configurable: true,
      writable: true,
      value: originalCreateObjectURL,
    });
    Object.defineProperty(URL, 'revokeObjectURL', {
      configurable: true,
      writable: true,
      value: originalRevokeObjectURL,
    });
  });
});

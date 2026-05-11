import { render, screen } from '@testing-library/react';
import React from 'react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { AsdocEditor } from './AsdocEditor';

const { mockUseAsdocEditor } = vi.hoisted(() => ({
  mockUseAsdocEditor: vi.fn(),
}));

vi.mock('@tiptap/react', () => ({
  EditorContent: ({ className }: { className: string }) => (
    <div data-testid="editor-content" className={className} />
  ),
}));

vi.mock('../hooks/useAsdocEditor', () => ({
  useAsdocEditor: (...args: unknown[]) => mockUseAsdocEditor(...args),
}));

vi.mock('../converters/AsciiDocTipTapConverter', () => ({
  AsciiDocTipTapConverter: {
    asciidocToTipTapJson: vi.fn().mockResolvedValue({ type: 'doc', content: [] }),
  },
}));

vi.mock('../converters/JsonToAsciiDocConverter', () => ({
  default: {
    convertToAsciiDoc: vi.fn().mockReturnValue(''),
  },
}));

vi.mock('../utils/security', () => ({
  normalizeUrlOrNull: vi.fn(),
}));

vi.mock('../i18n/I18nContext', () => ({
  useI18n: () => ({
    t: (key: string) => key,
  }),
}));

vi.mock('../hooks/useEditorState', () => ({
  useEditorState: () => ({
    isUpdating: false,
    setIsUpdating: vi.fn(),
    isProcessing: false,
    setIsProcessing: vi.fn(),
    processingProgress: { processed: 0, total: 0 },
    setProcessingProgress: vi.fn(),
  }),
}));

vi.mock('../hooks/useAsdocInsertion', () => ({
  useAsdocInsertion: () => ({
    handleInsertAsciiDoc: vi.fn(),
  }),
}));

vi.mock('../hooks/useEditorContextMenus', () => ({
  useEditorContextMenus: () => ({
    linkContextMenu: { visible: false, position: { x: 0, y: 0 }, linkData: null },
    tableContextMenu: { visible: false, position: { x: 0, y: 0 } },
    handleLinkContextMenu: vi.fn(),
    handleTableContextMenu: vi.fn(),
    handleCloseLinkContextMenu: vi.fn(),
    handleCloseTableContextMenu: vi.fn(),
  }),
}));

vi.mock('../hooks/useImageToolbar', () => ({
  useImageToolbar: () => ({
    visible: false,
    position: { x: 0, y: 0 },
  }),
}));

vi.mock('../hooks/useTableToolbar', () => ({
  useTableToolbar: () => ({
    visible: false,
    position: { x: 0, y: 0 },
    tableElement: null,
    showToolbar: vi.fn(),
    hideToolbar: vi.fn(),
    checkTableSelection: vi.fn(),
  }),
}));

vi.mock('../hooks/useFloatingToolbar', () => ({
  useFloatingToolbar: () => ({
    visible: true,
    position: { x: 10, y: 20 },
  }),
}));

vi.mock('./FloatingToolbar', () => ({
  FloatingToolbar: () => <div data-testid="floating-toolbar">Floating Toolbar</div>,
}));

vi.mock('../hooks/useEditorState', () => ({
  useEditorState: () => ({
    isUpdating: false,
    setIsUpdating: vi.fn(),
    isProcessing: false,
    setIsProcessing: vi.fn(),
    processingProgress: { processed: 0, total: 0 },
    setProcessingProgress: vi.fn(),
  }),
}));

describe('AsdocEditor extra coverage', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  const mockEditor = {
    commands: {
      clearContent: vi.fn(),
      setContent: vi.fn(),
      setEditable: vi.fn(),
    },
    chain: () => ({
      focus: vi.fn().mockReturnThis(),
      setTextSelection: vi.fn().mockReturnThis(),
      run: vi.fn(),
    }),
    getJSON: vi.fn().mockReturnValue({ type: 'doc', content: [] }),
    isFocused: false,
    isEmpty: true,
    isEditable: true,
    on: vi.fn(),
    off: vi.fn(),
    view: {
      updateState: vi.fn(),
      state: {},
    },
  };

  it('renders floating toolbar when mode is floating', () => {
    mockUseAsdocEditor.mockReturnValue({ editor: mockEditor });
    render(<AsdocEditor value="" onChange={() => {}} toolbarMode="floating" />);
    expect(screen.getByTestId('floating-toolbar')).toBeDefined();
  });

  it('applies autoheight class when autoHeight is true', () => {
    mockUseAsdocEditor.mockReturnValue({ editor: mockEditor });
    render(<AsdocEditor value="" onChange={() => {}} autoHeight={true} />);
    const content = screen.getByTestId('editor-content');
    expect(content.className).toContain('asdoc-editor-autoheight');
  });

  it('applies fixed height class when enableVerticalScroll is false', () => {
    mockUseAsdocEditor.mockReturnValue({ editor: mockEditor });
    render(<AsdocEditor value="" onChange={() => {}} enableVerticalScroll={false} />);
    const content = screen.getByTestId('editor-content');
    expect(content.className).toContain('min-h-full');
  });
});

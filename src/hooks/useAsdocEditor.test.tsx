import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import JsonToAsciiDocConverter from '../../src/converters/JsonToAsciiDocConverter';
import { useAsdocEditor } from '../../src/hooks/useAsdocEditor';

// Capture useEditor options
type MockEditorInstance = {
  getJSON: ReturnType<typeof vi.fn>;
  chain: ReturnType<typeof vi.fn>;
  isDestroyed: boolean;
  state: {
    doc: {
      eq: ReturnType<typeof vi.fn>;
    };
  };
};

type CapturedEditorOptions = {
  editable?: boolean;
  content?: string;
  extensions?: unknown[];
  editorProps?: {
    handlePaste?: (view: unknown, event: ClipboardEvent) => boolean;
  };
  onUpdate?: (props: { editor: MockEditorInstance }) => void;
  onBlur?: (props: { editor: MockEditorInstance }) => void;
  onFocus?: () => void;
  onCreate?: (props: { editor: MockEditorInstance }) => void;
};

let capturedOptions: CapturedEditorOptions = {};
const mockEditorInstance: MockEditorInstance = {
  getJSON: vi.fn(),
  chain: vi.fn().mockReturnValue({
    focus: vi.fn().mockReturnThis(),
    run: vi.fn(),
  }),
  isDestroyed: false,
  state: {
    doc: {
      eq: vi.fn().mockReturnValue(false), // Default: doc changed
    },
  },
};

vi.mock('@tiptap/react', () => ({
  useEditor: (options: CapturedEditorOptions) => {
    capturedOptions = options;
    return mockEditorInstance;
  },
}));

vi.mock('../../src/utils/logger', () => ({
  createLogger: () => ({
    warn: vi.fn(),
    info: vi.fn(),
    error: vi.fn(),
  }),
}));

vi.mock('../../src/converters/JsonToAsciiDocConverter', () => ({
  default: {
    convertToAsciiDoc: vi.fn(),
  },
}));

vi.mock('../../src/utils/selectionUtils', () => ({
  SelectionUtils: {
    getSelectionAsciiDocSyntax: vi.fn(),
  },
}));

describe('useAsdocEditor', () => {
  const defaultProps = {
    editable: true,
    placeholder: 'Placeholder',
    isUpdating: false,
    isProcessing: false,
    setIsProcessing: vi.fn(),
    setProcessingProgress: vi.fn(),
    setSelectionInfo: vi.fn(),
    setContent: vi.fn(),
    handleLinkContextMenu: vi.fn(),
    handleTableContextMenu: vi.fn(),
  };

  beforeEach(() => {
    capturedOptions = {};
    vi.clearAllMocks();
    mockEditorInstance.getJSON.mockReturnValue({ type: 'doc', content: [] });
  });

  it('initializes editor with correct configuration', () => {
    renderHook(() => useAsdocEditor(defaultProps));
    expect(capturedOptions).toBeDefined();
    expect(capturedOptions.editable).toBe(true);
    expect(capturedOptions.content).toBe('');
    // Check extensions count or specific extensions
    expect(capturedOptions.extensions).toBeDefined();
    expect(capturedOptions.extensions?.length ?? 0).toBeGreaterThan(0);
  });

  it('honors feature toggles and appends custom extensions', () => {
    renderHook(() => useAsdocEditor(defaultProps));
    const defaultExtensionCount = capturedOptions.extensions?.length ?? 0;

    const customExtension = { name: 'customExtension' };
    renderHook(() =>
      useAsdocEditor({
        ...defaultProps,
        enableImage: false,
        enableTable: false,
        enableCodeBlock: false,
        enableLink: false,
        extensions: [customExtension],
      }),
    );

    expect(capturedOptions.extensions).toContain(customExtension);
    expect(capturedOptions.extensions?.length ?? 0).toBeLessThan(defaultExtensionCount);
  });

  it('handles onUpdate callback', () => {
    const onChange = vi.fn();
    const onContentChange = vi.fn();

    renderHook(() =>
      useAsdocEditor({
        ...defaultProps,
        onChange,
        onContentChange,
      }),
    );

    vi.mocked(JsonToAsciiDocConverter.convertToAsciiDoc).mockReturnValue('== Heading');

    if (!capturedOptions.onUpdate) {
      throw new Error('onUpdate not captured');
    }
    const onUpdate = capturedOptions.onUpdate;

    act(() => {
      onUpdate({ editor: mockEditorInstance });
    });

    expect(defaultProps.setContent).toHaveBeenCalled();
    expect(onContentChange).toHaveBeenCalled();
    expect(onChange).toHaveBeenCalledWith('== Heading');
  });

  it('skips onUpdate if isUpdating or isProcessing', () => {
    const onChange = vi.fn();
    renderHook(() =>
      useAsdocEditor({
        ...defaultProps,
        isUpdating: true,
        onChange,
      }),
    );

    if (!capturedOptions.onUpdate) {
      throw new Error('onUpdate not captured');
    }
    const onUpdate = capturedOptions.onUpdate;

    act(() => {
      onUpdate({ editor: mockEditorInstance });
    });

    expect(onChange).not.toHaveBeenCalled();
  });

  it('handles onBlur callback', () => {
    const onChange = vi.fn();
    const onBlur = vi.fn();

    renderHook(() =>
      useAsdocEditor({
        ...defaultProps,
        onChange,
        onBlur,
      }),
    );

    vi.mocked(JsonToAsciiDocConverter.convertToAsciiDoc).mockReturnValue('== Heading');

    if (!capturedOptions.onBlur) {
      throw new Error('onBlur not captured');
    }
    const capturedOnBlur = capturedOptions.onBlur;

    act(() => {
      capturedOnBlur({ editor: mockEditorInstance });
    });

    expect(onChange).toHaveBeenCalledWith('== Heading');
    expect(onBlur).toHaveBeenCalled();
  });

  it('handles onFocus callback', () => {
    const onFocus = vi.fn();
    renderHook(() =>
      useAsdocEditor({
        ...defaultProps,
        onFocus,
      }),
    );

    if (!capturedOptions.onFocus) {
      throw new Error('onFocus not captured');
    }

    act(() => {
      capturedOptions.onFocus?.();
    });

    expect(onFocus).toHaveBeenCalled();
  });

  it('handles onCreate callback', () => {
    const onEditorReady = vi.fn();
    renderHook(() =>
      useAsdocEditor({
        ...defaultProps,
        onEditorReady,
      }),
    );

    if (!capturedOptions.onCreate) {
      throw new Error('onCreate not captured');
    }
    const onCreate = capturedOptions.onCreate;

    act(() => {
      onCreate({ editor: mockEditorInstance });
    });

    expect(onEditorReady).toHaveBeenCalledWith(mockEditorInstance);
  });
});

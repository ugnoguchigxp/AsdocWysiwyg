import { fireEvent, render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { EditorChrome } from '../../src/components/EditorChrome';

const mockAsdocToolbar = vi.fn();
const mockAsdocSyntaxStatus = vi.fn();

vi.mock('../../src/components/AsdocToolbar', () => ({
  AsdocToolbar: (props: unknown) => {
    mockAsdocToolbar(props);
    return <div data-testid="asdoc-toolbar" />;
  },
}));

vi.mock('../../src/components/AsdocSyntaxStatus', () => ({
  AsdocSyntaxStatus: (props: unknown) => {
    mockAsdocSyntaxStatus(props);
    return <div data-testid="asdoc-syntax-status" />;
  },
}));

describe('EditorChrome', () => {
  it('renders toolbar and passes props', () => {
    render(
      <EditorChrome
        editor={{} as Parameters<typeof EditorChrome>[0]['editor']}
        selectionInfo={
          { selectedText: 'text' } as Parameters<typeof EditorChrome>[0]['selectionInfo']
        }
        editable={true}
        toolbarMode="fixed"
        effectiveShowSyntaxStatus={false}
        effectiveShowPasteDebug={false}
        showDownloadButton={true}
        onDownloadAsAsciiDoc={vi.fn()}
        onInsertAsciiDoc={vi.fn()}
        pasteEvents={[]}
        onClearPasteEvents={vi.fn()}
      >
        <div data-testid="child" />
      </EditorChrome>,
    );

    expect(screen.getByTestId('asdoc-toolbar')).toBeDefined();
    expect(screen.getByTestId('child')).toBeDefined();
    expect(mockAsdocToolbar).toHaveBeenCalled();
  });

  it('renders syntax status when enabled', () => {
    render(
      <EditorChrome
        editor={{} as Parameters<typeof EditorChrome>[0]['editor']}
        selectionInfo={
          { selectedText: 'text' } as Parameters<typeof EditorChrome>[0]['selectionInfo']
        }
        editable={true}
        toolbarMode="hidden"
        effectiveShowSyntaxStatus={true}
        effectiveShowPasteDebug={false}
        showDownloadButton={false}
        onDownloadAsAsciiDoc={vi.fn()}
        onInsertAsciiDoc={vi.fn()}
        pasteEvents={[]}
        onClearPasteEvents={vi.fn()}
      >
        <div />
      </EditorChrome>,
    );

    expect(screen.getByTestId('asdoc-syntax-status')).toBeDefined();
    expect(mockAsdocSyntaxStatus).toHaveBeenCalled();
  });

  it('renders paste debug panel and clears events', () => {
    const onClearPasteEvents = vi.fn();
    render(
      <EditorChrome
        editor={{} as Parameters<typeof EditorChrome>[0]['editor']}
        selectionInfo={null}
        editable={true}
        toolbarMode="hidden"
        effectiveShowSyntaxStatus={false}
        effectiveShowPasteDebug={true}
        showDownloadButton={false}
        onDownloadAsAsciiDoc={vi.fn()}
        onInsertAsciiDoc={vi.fn()}
        pasteEvents={[
          {
            timestamp: 1,
            type: 'text/plain',
            content: 'a',
            result: 'b',
          },
        ]}
        onClearPasteEvents={onClearPasteEvents}
      >
        <div />
      </EditorChrome>,
    );

    const clearButton = screen.getByRole('button', { name: 'asciidoc_editor.clear' });
    fireEvent.click(clearButton);
    expect(onClearPasteEvents).toHaveBeenCalled();
  });
});

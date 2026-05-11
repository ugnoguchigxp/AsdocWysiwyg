/**
 * FloatingToolbar - Floating toolbar that appears near text selection
 *
 * This component renders a toolbar that floats above the current text selection
 * in the editor, providing quick access to formatting options.
 */
import { forwardRef } from 'react';

import type { Editor } from '@tiptap/react';

import { AsdocToolbar } from './AsdocToolbar';

export interface FloatingToolbarProps {
  /** TipTap editor instance */
  editor: Editor;
  /** Whether the toolbar should be visible */
  visible: boolean;
  /** Position of the toolbar relative to editor container */
  position: { top: number; left: number };
  /** Handler for inserting AsciiDoc */
  onInsertAsciiDoc: (asciidoc: string, cursorOffset?: number) => void;
  /** Currently selected text */
  selectedText?: string;
  /** Whether the editor is in editable mode */
  editable: boolean;
  /** Whether to show download button */
  showDownloadButton?: boolean;
  /** Handler for download action */
  onDownloadAsAsciiDoc?: () => void;
  /** Handler for image source selection */
  onImageSourceSelect?: (file: File) => string | Promise<string>;
  enableImage?: boolean;
  enableTable?: boolean;
  enableCodeBlock?: boolean;
  enableLink?: boolean;
}

/**
 * FloatingToolbar component
 *
 * Renders a floating toolbar above the current text selection
 */
export const FloatingToolbar = forwardRef<HTMLDivElement, FloatingToolbarProps>(
  (
    {
      editor,
      visible,
      position,
      onInsertAsciiDoc,
      selectedText = '',
      editable,
      showDownloadButton = false,
      onDownloadAsAsciiDoc,
      onImageSourceSelect,
      enableImage = true,
      enableTable = true,
      enableCodeBlock = true,
      enableLink = true,
    },
    ref,
  ) => {
    if (!visible || !editable) {
      return null;
    }

    // Check if there is text selection
    const hasTextSelection = selectedText.trim().length > 0;

    return (
      <div
        ref={ref}
        className="floating-toolbar absolute z-50 transform -translate-x-1/2 transition-opacity duration-150"
        style={{
          top: position.top,
          left: position.left,
          opacity: visible ? 1 : 0,
          pointerEvents: visible ? 'auto' : 'none',
        }}
        // Prevent focus from leaving the editor when clicking toolbar
        onMouseDown={(e) => {
          // Stop propagation but don't prevent default to allow clicks
          e.stopPropagation();
        }}
      >
        <div className="bg-popover border border-border rounded-ui shadow-lg p-ui-y">
          <AsdocToolbar
            onInsertAsciiDoc={onInsertAsciiDoc}
            selectedText={selectedText}
            disabled={!editable}
            editor={editor}
            showDownloadButton={showDownloadButton}
            onDownloadAsAsciiDoc={onDownloadAsAsciiDoc}
            onImageSourceSelect={onImageSourceSelect}
            isFloating={true}
            hasTextSelection={hasTextSelection}
            enableImage={enableImage}
            enableTable={enableTable}
            enableCodeBlock={enableCodeBlock}
            enableLink={enableLink}
          />
        </div>
      </div>
    );
  },
);

FloatingToolbar.displayName = 'FloatingToolbar';

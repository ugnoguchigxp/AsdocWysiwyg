import type { AnyExtension } from '@tiptap/core';
import CharacterCount from '@tiptap/extension-character-count';
// Image import replaced by ImageExtension
// Link import replaced by CustomLink
import { Table } from '@tiptap/extension-table';
import TableCell from '@tiptap/extension-table-cell';
import TableHeader from '@tiptap/extension-table-header';
import TableRow from '@tiptap/extension-table-row';
import Typography from '@tiptap/extension-typography';
import { type Editor, type JSONContent, useEditor } from '@tiptap/react';
import StarterKit from '@tiptap/starter-kit';
import { common, createLowlight } from 'lowlight';
import { useRef } from 'react';

import JsonToAsciiDocConverter from '../converters/JsonToAsciiDocConverter';
import { AdmonitionExtension } from '../extensions/AdmonitionExtension';
import { createAsciiDocPasteExtension } from '../extensions/AsciiDocPasteExtension';
import { createAsciiDocShortcutsExtension } from '../extensions/AsciiDocShortcutsExtension';
import { CustomCodeBlock } from '../extensions/CustomCodeBlock';
import { CustomLink } from '../extensions/CustomLink';
import { ImageExtension } from '../extensions/ImageExtension';
import { createLinkClickExtension } from '../extensions/LinkClickExtension';
import { RawAsciiDocBlockExtension } from '../extensions/RawAsciiDocBlockExtension';
import { createTableRightClickExtension } from '../extensions/TableRightClickExtension';
import type { AsciiDocIncludeResolver } from '../types/asciidoc';
import type { ExtendedEditor } from '../types/editor';
import { createLogger } from '../utils/logger';
import { normalizeUrlOrNull } from '../utils/security';
import { type ISelectionInfo, SelectionUtils } from '../utils/selectionUtils';

const logger = createLogger('useAsdocEditor');

interface UseAsdocEditorProps {
  value?: string;
  editable: boolean;
  placeholder: string;
  enableImage?: boolean;
  enableTable?: boolean;
  enableCodeBlock?: boolean;
  enableLink?: boolean;
  publicImagePathPrefix?: string;
  includeMap?: Record<string, string>;
  includeResolver?: AsciiDocIncludeResolver;
  asciidocAttributes?: Record<string, string | number | boolean | null | undefined>;
  preserveUnresolvedDirectives?: boolean;
  maxIncludeDepth?: number;
  onContentChange?: (content: JSONContent) => void;
  onChange?: (asciidoc: string) => void;
  onBlur?: () => void;
  onFocus?: () => void;
  onSelectionChange?: (selection: ISelectionInfo) => void;
  onEditorReady?: (editor: Editor) => void;
  onImageSourceSelect?: (file: File) => string | Promise<string>;
  extensions?: unknown[];
  isUpdating: boolean;
  isProcessing: boolean;
  setIsProcessing: (isProcessing: boolean) => void;
  setProcessingProgress: (progress: { processed: number; total: number }) => void;
  setSelectionInfo: (info: ISelectionInfo | null) => void;
  setContent: (content: JSONContent) => void;
  handleLinkContextMenu: (
    event: React.MouseEvent,
    linkData: { href: string; text: string; from: number; to: number },
  ) => void;
  handleTableContextMenu: (event: React.MouseEvent) => void;
  pendingImagesRef: React.MutableRefObject<Map<string, File>>;
}

const EDITOR_CLASS_NAMES =
  'asdoc-wysiwyg-editor prose-mirror-content min-h-[300px] p-ui-modal focus:outline-none';

export const useAsdocEditor = ({
  value: _value,
  editable,
  placeholder,
  enableImage = true,
  enableTable = true,
  enableCodeBlock = true,
  enableLink = true,
  publicImagePathPrefix,
  includeMap,
  includeResolver,
  asciidocAttributes,
  preserveUnresolvedDirectives,
  maxIncludeDepth,
  onContentChange,
  onChange,
  onBlur,
  onFocus,
  onSelectionChange,
  onEditorReady,
  onImageSourceSelect,
  extensions = [],
  isUpdating,
  isProcessing,
  setIsProcessing,
  setProcessingProgress,
  setSelectionInfo,
  setContent,
  handleLinkContextMenu,
  handleTableContextMenu,
  pendingImagesRef,
}: UseAsdocEditorProps) => {
  const lowlight = createLowlight(common);
  // biome-ignore lint/suspicious/noExplicitAny: ProseMirror Node type definition is elusive
  const lastEmittedDocRef = useRef<any>(null);

  const editorExtensions: AnyExtension[] = [
    StarterKit.configure({
      codeBlock: false,
      link: false,
      blockquote: {
        HTMLAttributes: {
          class: 'blockquote-custom',
        },
      },
    }),
    ...(enableCodeBlock
      ? [
          CustomCodeBlock.configure({
            lowlight,
          }),
        ]
      : []),
    AdmonitionExtension,
    RawAsciiDocBlockExtension,
    ...(enableTable
      ? [
          Table.configure({
            resizable: true,
            handleWidth: 5,
            cellMinWidth: 40,
            lastColumnResizable: true,
            allowTableNodeSelection: true,
            HTMLAttributes: {
              class: 'asdoc-advance-table',
            },
          }),
          TableRow,
          TableHeader,
          TableCell,
          createTableRightClickExtension(handleTableContextMenu),
        ]
      : []),
    ...(enableLink
      ? [
          CustomLink.configure({
            openOnClick: false,
            validate: (href) => {
              return !!normalizeUrlOrNull(href);
            },
          }),
          createLinkClickExtension(handleLinkContextMenu),
        ]
      : []),
    ...(enableImage
      ? [
          ImageExtension.configure({
            inline: false,
            allowBase64: false,
            HTMLAttributes: {
              class: 'max-w-full h-auto rounded-lg shadow-sm border border-border my-2',
            },
          }),
        ]
      : []),
    CharacterCount,
    Typography,
    createAsciiDocShortcutsExtension(),
    createAsciiDocPasteExtension(
      setIsProcessing,
      setProcessingProgress,
      () => {
        if (editor && onChange) {
          try {
            const json = editor.getJSON();
            const asciidoc = JsonToAsciiDocConverter.convertToAsciiDoc(json);
            onChange(asciidoc);
          } catch (error) {
            logger.warn('⚠️ Failed to update onChange after paste:', error);
          }
        }
      },
      {
        publicImagePathPrefix,
        includeMap,
        includeResolver,
        attributes: asciidocAttributes,
        preserveUnresolvedDirectives,
        maxIncludeDepth,
      },
    ),
    ...(extensions as AnyExtension[]),
  ];

  const editor = useEditor({
    enableContentCheck: false,
    emitContentError: true,
    onContentError: ({ error }) => {
      logger.warn('🚨 TipTap Content Error (handled):', error);
    },
    extensions: editorExtensions,
    content: '',
    editable,
    editorProps: {
      attributes: {
        class: EDITOR_CLASS_NAMES,
        'data-placeholder': placeholder,
      },
      handleDrop: (_view, event) => {
        if (!editable) return false;

        const files = Array.from(event.dataTransfer?.files || []);
        const imageFiles = files.filter((file) => file.type.startsWith('image/'));

        // If dropping images, let the parent component handle it
        // This prevents double insertion (once by TipTap, once by parent onDrop)
        // and allows parent to handle cursor positioning logic using refs
        if (imageFiles.length > 0) {
          return false;
        }
        return false;
      },
      handlePaste: (view, event) => {
        if (!editable) return false;

        const items = Array.from(event.clipboardData?.items || []);
        const imageItems = items.filter((item) => item.type.startsWith('image/'));

        if (enableImage && imageItems.length > 0) {
          event.preventDefault();

          for (const item of imageItems) {
            const file = item.getAsFile();
            if (file) {
              const handleUrl = (url: string) => {
                if (url) {
                  if (url.startsWith('blob:')) {
                    pendingImagesRef.current.set(url, file);
                  }
                  const { state } = view;
                  const { selection } = state;
                  const transaction = state.tr.replaceWith(
                    selection.from,
                    selection.to,
                    state.schema.nodes.image.create({ src: url }),
                  );
                  view.dispatch(transaction);
                }
              };

              if (onImageSourceSelect) {
                Promise.resolve(onImageSourceSelect(file))
                  .then(handleUrl)
                  .catch((error) => {
                    logger.error('Failed to handle pasted image:', error);
                  });
              } else {
                const blobUrl = URL.createObjectURL(file);
                handleUrl(blobUrl);
              }
            }
          }
          return true;
        }
        return false;
      },
    },
    onUpdate: ({ editor }) => {
      if (isUpdating || (editor as ExtendedEditor).__preventUpdate || isProcessing) {
        return;
      }

      const { doc } = editor.state;

      const json = editor.getJSON();
      setContent(json);

      if (onContentChange) {
        onContentChange(json);
      }

      // Only convert if listeners exist
      if (onChange) {
        try {
          const asciidoc = JsonToAsciiDocConverter.convertToAsciiDoc(json);
          if (onChange) onChange(asciidoc);

          // Update reference
          lastEmittedDocRef.current = doc;
        } catch (error) {
          logger.warn('⚠️ AsciiDoc conversion failed in onUpdate:', error);
        }
      }
    },
    onBlur: ({ editor }) => {
      onBlur?.();

      // Optimization: Skip conversion if document hasn't changed since last update
      if (lastEmittedDocRef.current && editor.state.doc.eq(lastEmittedDocRef.current)) {
        return;
      }

      const hasListeners = onChange;
      if (hasListeners) {
        try {
          const json = editor.getJSON();
          const asciidoc = JsonToAsciiDocConverter.convertToAsciiDoc(json);
          if (onChange) onChange(asciidoc);

          lastEmittedDocRef.current = editor.state.doc;
        } catch (error) {
          logger.warn('⚠️ AsciiDoc conversion failed in onBlur:', error);
        }
      }
    },
    onFocus: () => {
      onFocus?.();
    },
    onSelectionUpdate: ({ editor }) => {
      try {
        const newSelectionInfo = SelectionUtils.getSelectionAsciiDocSyntax(editor);
        setSelectionInfo(newSelectionInfo);

        if (onSelectionChange && newSelectionInfo) {
          onSelectionChange(newSelectionInfo);
        }
      } catch (error) {
        logger.warn('⚠️ AsdocEditor: Selection update failed:', error);
        setSelectionInfo(null);
      }
    },
    onCreate: ({ editor }) => {
      try {
        if (onEditorReady) {
          onEditorReady(editor);
        }
      } catch (error) {
        logger.warn('⚠️ AsdocEditor: onEditorReady callback failed:', error);
      }
    },
  });

  return {
    editor,
  };
};

/**
 * AsdocToolbar - AsciiDoc formatting toolbar
 *
 * Toolbar component for applying various AsciiDoc formatting
 */

import React from 'react';

import type { Editor } from '@tiptap/react';
import {
  Bold,
  Code,
  FileCode,
  Image as ImageIcon,
  Info,
  Italic,
  Link2,
  List,
  ListOrdered,
  Quote,
  Smile,
  Strikethrough,
  Table,
} from './ui/icons';

import { useI18n } from '../i18n/I18nContext';
import { I18N_KEYS } from '../types/index';
import { createLogger } from '../utils/logger';
import { EmojiPicker } from './EmojiPicker';
import { ImagePicker } from './ImagePicker';
import { DownloadMenu } from './toolbar/DownloadMenu';
import { HeadingMenu } from './toolbar/HeadingMenu';
import { LinkModal } from './toolbar/LinkModal';
import { ToolbarButton } from './toolbar/ToolbarButton';

const log = createLogger('AsdocToolbar');

const ADMONITION_TYPES = ['NOTE', 'TIP', 'IMPORTANT', 'WARNING', 'CAUTION'] as const;
type AdmonitionType = (typeof ADMONITION_TYPES)[number];
const ADMONITION_LABEL_KEYS: Record<AdmonitionType, keyof typeof I18N_KEYS.admonition> = {
  NOTE: 'note',
  TIP: 'tip',
  IMPORTANT: 'important',
  WARNING: 'warning',
  CAUTION: 'caution',
};

interface AsdocToolbarProps {
  onInsertAsciiDoc: (asciidoc: string, cursorOffset?: number) => void;
  onImageUploadComplete?: (asciidocImageUrl: string) => void;
  onImageSourceSelect?: (file: File) => string | Promise<string>;
  disabled?: boolean;
  selectedText?: string;
  editor?: Editor | null; // TipTap editor instance (for table operations)
  showDownloadButton?: boolean; // Show download button flag
  onDownloadAsAsciiDoc?: () => void;
  isFloating?: boolean; // Whether this is a floating toolbar
  hasTextSelection?: boolean; // Whether text is currently selected
  enableImage?: boolean;
  enableTable?: boolean;
  enableCodeBlock?: boolean;
  enableLink?: boolean;
}

export const AsdocToolbar: React.FC<AsdocToolbarProps> = ({
  onInsertAsciiDoc,
  onImageSourceSelect,
  disabled = false,
  selectedText = '',
  editor,
  showDownloadButton = false,
  onDownloadAsAsciiDoc,
  isFloating = false,
  hasTextSelection = false,
  enableImage = true,
  enableTable = true,
  enableCodeBlock = true,
  enableLink = true,
}) => {
  const { t } = useI18n();
  const [showHeadingMenu, setShowHeadingMenu] = React.useState(false);
  const [showLinkModal, setShowLinkModal] = React.useState(false);
  const [showDownloadMenu, setShowDownloadMenu] = React.useState(false);
  const [showEmojiPicker, setShowEmojiPicker] = React.useState(false);
  const [showImagePicker, setShowImagePicker] = React.useState(false);
  const [showAdmonitionMenu, setShowAdmonitionMenu] = React.useState(false);

  const handleLinkClick = () => {
    setShowLinkModal(true);
  };

  const handleLinkModalClose = () => {
    setShowLinkModal(false);
  };

  const handleDownloadToggle = () => {
    setShowDownloadMenu(!showDownloadMenu);
  };

  // TipTap table insertion handler (insert as HTML table)
  const handleTableInsert = () => {
    if (!editor) {
      log.warn('⚠️ Editor instance not available - editor prop not provided');
      log.warn(
        '⚠️ This indicates the editor prop is not being passed correctly from parent components',
      );
      log.warn('⚠️ Fallback: Inserting AsciiDoc text instead of HTML table');
      onInsertAsciiDoc('|===\n| Column1 | Column2\n\n| Content1\n| Content2\n|===', 0);
      return;
    }

    log.debug('🔧 TableInsert: Starting table insertion');
    log.debug('🔧 TableInsert: Editor instance:', !!editor);
    log.debug('🔧 TableInsert: Editor commands available:', Object.keys(editor.commands));
    log.debug(
      '🔧 TableInsert: Editor extensions:',
      editor.extensionManager.extensions.map((ext) => ext.name),
    );

    // Check if insertTable command is available
    if (!editor.commands.insertTable) {
      log.error(
        '❌ insertTable command not available. Available commands:',
        Object.keys(editor.commands),
      );
      log.debug(
        '🔍 Checking for table-related commands:',
        Object.keys(editor.commands).filter((cmd) => cmd.toLowerCase().includes('table')),
      );
    }

    try {
      log.debug('🔧 TableInsert: Attempting insertTable command...');

      // Use TipTap's table insertion command (resizable 2x2 table)
      // Using parameter format according to official documentation
      const success = editor.commands.insertTable({
        rows: 2,
        cols: 2,
        withHeaderRow: true,
      });

      log.debug('🔧 TableInsert: insertTable command result:', success);

      if (success) {
        log.debug('✅ Table inserted successfully using TipTap insertTable command');
      } else {
        log.warn('⚠️ TipTap insertTable command failed, trying JSON fallback...');

        // Fallback: Insert directly in JSON format
        const tableJson = {
          type: 'table',
          attrs: {
            'data-column-widths': '200,200',
            'data-table-width': '400',
          },
          content: [
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableHeader',
                  attrs: {},
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Column1' }] }],
                },
                {
                  type: 'tableHeader',
                  attrs: {},
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Column2' }] }],
                },
              ],
            },
            {
              type: 'tableRow',
              content: [
                {
                  type: 'tableCell',
                  attrs: {},
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Content1' }] }],
                },
                {
                  type: 'tableCell',
                  attrs: {},
                  content: [{ type: 'paragraph', content: [{ type: 'text', text: 'Content2' }] }],
                },
              ],
            },
          ],
        };

        log.debug('🔧 TableInsert: Attempting JSON insertion - table size: 2x2');
        const jsonSuccess = editor.commands.insertContent(tableJson);
        log.debug('📋 TableInsert: JSON table insertion result:', jsonSuccess);

        if (jsonSuccess) {
          log.debug('✅ Table inserted successfully using JSON fallback');
        } else {
          log.error('❌ JSON table insertion also failed');
          throw new Error('Both insertTable and JSON insertion failed');
        }
      }
    } catch (error) {
      log.error('❌ Table insertion completely failed:', error);
      log.debug('🔧 TableInsert: Falling back to AsciiDoc text insertion');
      onInsertAsciiDoc('|===\n| Column1 | Column2\n\n| Content1\n| Content2\n|===', 0);
    }
  };

  // Direct formatting handlers using TipTap commands
  const handleToggleBold = () => {
    if (!editor) return;
    editor.chain().toggleBold().focus(undefined, { scrollIntoView: false }).run();
  };

  const handleToggleItalic = () => {
    if (!editor) return;
    editor.chain().toggleItalic().focus(undefined, { scrollIntoView: false }).run();
  };

  const handleToggleStrike = () => {
    if (!editor) return;
    editor.chain().toggleStrike().focus(undefined, { scrollIntoView: false }).run();
  };

  const handleToggleInlineCode = () => {
    if (!editor) return;
    editor.chain().toggleCode().focus(undefined, { scrollIntoView: false }).run();
  };

  const handleToggleBlockquote = () => {
    if (!editor) return;
    onInsertAsciiDoc('____\n\n____');
  };

  const handleToggleBulletList = () => {
    if (!editor) return;
    onInsertAsciiDoc('* ');
  };

  const handleToggleOrderedList = () => {
    if (!editor) return;
    onInsertAsciiDoc('. ');
  };

  const handleToggleCodeBlock = () => {
    if (!editor) return;
    onInsertAsciiDoc('[source]\n----\n\n----');
  };

  const handleInsertAdmonition = (type: AdmonitionType) => {
    if (!editor) return;
    const content = selectedText.trim();
    const asciidoc = content ? `[${type}]\n====\n${content}\n====` : `${type}: `;
    onInsertAsciiDoc(asciidoc);
    setShowAdmonitionMenu(false);
  };

  const handleEmojiSelect = (emoji: string) => {
    if (editor) {
      editor.chain().focus().insertContent(emoji).run();
    }
  };

  const handleInsertImageAsciiDoc = (asciidoc: string) => {
    onInsertAsciiDoc(asciidoc);
    setShowImagePicker(false);
  };

  const toolbarItems = [
    {
      icon: Bold,
      title: t(I18N_KEYS.bold),
      onClick: handleToggleBold,
      group: 'text',
      requiresSelection: true, // Only show when text is selected
    },
    {
      icon: Italic,
      title: t(I18N_KEYS.italic),
      onClick: handleToggleItalic,
      group: 'text',
      requiresSelection: true,
    },
    {
      icon: Strikethrough,
      title: t(I18N_KEYS.strikethrough),
      onClick: handleToggleStrike,
      group: 'text',
      requiresSelection: true,
    },
    {
      icon: Code,
      title: t(I18N_KEYS.code),
      onClick: handleToggleInlineCode,
      group: 'code',
      requiresSelection: true,
    },
    {
      icon: Link2,
      title: t(I18N_KEYS.insertLink),
      onClick: handleLinkClick,
      group: 'media',
      requiresSelection: false, // Can be used with or without selection
      showAlways: true, // Always show this button
      enabled: enableLink,
    },
    {
      icon: Quote,
      title: t(I18N_KEYS.blockquote),
      onClick: handleToggleBlockquote,
      group: 'block',
      showAlways: true, // Show in both selection and non-selection modes
    },
    {
      icon: FileCode,
      title: t(I18N_KEYS.insertCodeBlock),
      onClick: handleToggleCodeBlock,
      group: 'code',
      showAlways: true, // Show in both selection and non-selection modes
      enabled: enableCodeBlock,
    },
    {
      icon: Info,
      title: t(I18N_KEYS.insertAdmonition),
      onClick: () => {
        setShowAdmonitionMenu(!showAdmonitionMenu);
        setShowEmojiPicker(false);
        setShowHeadingMenu(false);
        setShowDownloadMenu(false);
        setShowImagePicker(false);
      },
      group: 'block',
      requiresSelection: false,
      showAlways: true,
    },
    {
      icon: List,
      title: t(I18N_KEYS.bulletList),
      onClick: handleToggleBulletList,
      group: 'list',
      requiresSelection: false,
    },
    {
      icon: ListOrdered,
      title: t(I18N_KEYS.orderedList),
      onClick: handleToggleOrderedList,
      group: 'list',
      requiresSelection: false,
    },
    {
      icon: ImageIcon,
      title: t(I18N_KEYS.image.button),
      onClick: () => {
        setShowImagePicker(!showImagePicker);
        setShowEmojiPicker(false);
        setShowHeadingMenu(false);
        setShowDownloadMenu(false);
      },
      group: 'media',
      requiresSelection: false,
      enabled: enableImage,
    },
    {
      icon: Table,
      title: t(I18N_KEYS.insertTable),
      onClick: handleTableInsert,
      group: 'block',
      requiresSelection: false,
      enabled: enableTable,
    },
    {
      icon: Smile,
      title: t(I18N_KEYS.emoji.button),
      onClick: () => setShowEmojiPicker(!showEmojiPicker),
      group: 'insert',
      requiresSelection: false,
    },
  ];

  // Filter toolbar items based on floating mode and selection state
  const enabledToolbarItems = toolbarItems.filter((item) => item.enabled !== false);
  const filteredItems = isFloating
    ? enabledToolbarItems.filter((item) => {
        // Always show items marked with showAlways
        if ('showAlways' in item && item.showAlways) {
          return true;
        }
        // In floating mode, show items based on selection state
        if (hasTextSelection) {
          // When text is selected, show formatting buttons
          return item.requiresSelection;
        }
        // When no text is selected, show insertion buttons
        return !item.requiresSelection;
      })
    : enabledToolbarItems; // In fixed mode, show all enabled items

  // Popover alignment ref: 'left' means extends right, 'right' means extends left
  const popoverAlignRef = React.useRef<'left' | 'right'>('left');
  const rootRef = React.useRef<HTMLDivElement>(null);
  const [, forceUpdate] = React.useReducer((x) => x + 1, 0);

  // Simple positioning: if button is in right half of viewport, extend left
  const handleButtonClick = (e: React.MouseEvent, originalOnClick: () => void) => {
    const buttonRect = e.currentTarget.getBoundingClientRect();
    const buttonCenter = buttonRect.left + buttonRect.width / 2;
    const viewportWidth = window.innerWidth;

    // Simple rule: if button center is in the right half, extend to the left
    popoverAlignRef.current = buttonCenter > viewportWidth / 2 ? 'right' : 'left';

    originalOnClick();
    forceUpdate();
  };

  // Helper to get placement classes
  const getPopoverClasses = () => {
    if (popoverAlignRef.current === 'right') {
      return 'absolute top-full right-0 mt-ui-y z-20';
    }
    return 'absolute top-full left-0 mt-ui-y z-20';
  };

  return (
    <div ref={rootRef} className="mw-toolbar-root flex items-center space-x-1">
      {/* HeadingMenu - always show (works with or without selection) */}
      <HeadingMenu
        isOpen={showHeadingMenu}
        disabled={disabled}
        onToggle={() => setShowHeadingMenu(!showHeadingMenu)}
        onClose={() => setShowHeadingMenu(false)}
        onInsertAsciiDoc={onInsertAsciiDoc}
        t={t}
      />

      {/* Other toolbar items */}
      {filteredItems.map((item) => {
        const Icon = item.icon;

        return (
          <div key={`${item.group}:${item.title}`} className="relative group">
            <ToolbarButton
              icon={Icon}
              title={item.title}
              onClick={(e) => handleButtonClick(e, item.onClick)}
              disabled={disabled}
            />

            {item.icon === Smile && showEmojiPicker && (
              <div className={getPopoverClasses()}>
                <EmojiPicker
                  onSelect={handleEmojiSelect}
                  onClose={() => setShowEmojiPicker(false)}
                  disabled={disabled}
                  t={t}
                />
              </div>
            )}

            {item.icon === ImageIcon && showImagePicker && (
              <div className={getPopoverClasses()}>
                <ImagePicker
                  onInsertAsciiDoc={handleInsertImageAsciiDoc}
                  onClose={() => setShowImagePicker(false)}
                  onImageSourceSelect={onImageSourceSelect}
                  disabled={disabled}
                  t={t}
                />
              </div>
            )}

            {item.icon === Info && showAdmonitionMenu && (
              <div
                className={`${getPopoverClasses()} w-44 rounded-ui border border-border bg-popover p-ui-y shadow-lg`}
              >
                <div className="grid gap-1">
                  {ADMONITION_TYPES.map((type) => (
                    <button
                      key={type}
                      type="button"
                      className="w-full rounded-ui px-ui-x py-ui-y text-left text-sm text-popover-foreground hover:bg-accent hover:text-accent-foreground"
                      onClick={() => handleInsertAdmonition(type)}
                      disabled={disabled}
                    >
                      {t(I18N_KEYS.admonition[ADMONITION_LABEL_KEYS[type]])}
                    </button>
                  ))}
                </div>
              </div>
            )}
          </div>
        );
      })}

      {/* Download button */}
      {showDownloadButton && (
        <DownloadMenu
          isOpen={showDownloadMenu}
          disabled={disabled}
          onToggle={handleDownloadToggle}
          onClose={() => setShowDownloadMenu(false)}
          onDownloadAsAsciiDoc={() => {
            if (onDownloadAsAsciiDoc) {
              onDownloadAsAsciiDoc();
            }
          }}
          t={t}
        />
      )}

      {/* Link modal */}
      {enableLink && (
        <LinkModal
          isOpen={showLinkModal}
          selectedText={selectedText}
          onInsertAsciiDoc={(asciidoc) => {
            onInsertAsciiDoc(asciidoc);
          }}
          onClose={handleLinkModalClose}
          t={t}
        />
      )}
    </div>
  );
};

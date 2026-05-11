import type { Editor, JSONContent } from '@tiptap/core';
import type { AsciiDocIncludeResolver } from './asciidoc';

/**
 * Language option for code blocks
 */
export interface ILanguageOption {
  value: string;
  label: string;
}

/**
 * Selection information
 */
export interface ISelectionInfo {
  selectedText: string;
  asciidocSyntax: string;
  nodeType: string;
  marks: string[];
  from?: number;
  to?: number;
}

/**
 * Toolbar display mode
 * - 'fixed': Fixed toolbar at the top of the editor (default)
 * - 'hidden': No toolbar displayed
 * - 'floating': Floating toolbar appears near cursor/selection
 */
export type ToolbarMode = 'fixed' | 'hidden' | 'floating';

/**
 * Main editor props
 */
export interface IAsdocEditorProps {
  // Content (required)
  value?: string; // AsciiDoc string (preferred)
  onChange?: (value: string) => void;

  // Editor settings
  editable?: boolean; // Enable editing (default: true)

  // Feature toggles
  enableImage?: boolean; // Image insertion (default: true)
  enableTable?: boolean; // Tables (default: true)
  enableCodeBlock?: boolean; // Code blocks (default: true)
  enableLink?: boolean; // Links (default: true)

  publicImagePathPrefix?: string;
  includeMap?: Record<string, string>;
  includeResolver?: AsciiDocIncludeResolver;
  asciidocAttributes?: Record<string, string | number | boolean | null | undefined>;
  preserveUnresolvedDirectives?: boolean;
  maxIncludeDepth?: number;

  // Styling
  className?: string;
  style?: React.CSSProperties;

  // Events
  onBlur?: () => void;
  onFocus?: () => void;
  onContentChange?: (content: JSONContent) => void;
  onSelectionChange?: (selectionInfo: ISelectionInfo | null) => void;
  onEditorReady?: (editor: Editor) => void;
  /**
   * Callback to handle image file selection or drop/paste.
   * Returns a URL (persistent or blob:) to be used in the image node.
   */
  onImageSourceSelect?: (file: File) => string | Promise<string>;

  // Advanced settings
  extensions?: unknown[]; // Custom TipTap extensions
  supportedLanguages?: ILanguageOption[]; // Code block languages
  showSyntaxStatus?: boolean; // Show syntax status bar (default: follows debug/editable)
  /**
   * Toolbar display mode (default: 'fixed')
   * - 'fixed': Fixed toolbar at the top
   * - 'hidden': No toolbar
   * - 'floating': Floating toolbar near selection
   */
  toolbarMode?: ToolbarMode;
  enableVerticalScroll?: boolean; // Enable vertical scrolling (default: true)
  autoHeight?: boolean; // Auto-adjust height (default: false)
  showDownloadButton?: boolean; // Show download button (default: false)
  downloadFilename?: string; // Download filename (default: 'document.adoc')
  showPasteDebug?: boolean; // Show paste debug panel (default: false)
  debug?: boolean; // Debug mode - shows syntax status and paste debug (default: false)
}

/**
 * Interface for exposing internal editor functionality to the host application
 */
export interface IAsdocEditorRef {
  /**
   * Returns the current AsciiDoc content of the editor.
   */
  getAsciiDoc: () => string;

  /**
   * Returns a map of blob: URLs and their associated File objects that have not been uploaded yet.
   */
  getPendingFiles: () => Map<string, File>;

  /**
   * Uploads all pending images using the provided function and replaces blob: URLs with the returned URLs.
   * Returns the updated AsciiDoc content.
   */
  finalizeImages: (uploadFn: (file: File) => Promise<string>) => Promise<string>;
}

/**
 * i18n translation keys (for external i18n systems)
 * Use these keys with your i18n library (e.g., react-i18next, next-i18n)
 */
export const I18N_KEYS = {
  placeholder: 'asciidoc_editor.placeholder',
  deleteButton: 'asciidoc_editor.delete_button',
  renderButton: 'asciidoc_editor.render_button',
  cancelButton: 'asciidoc_editor.cancel_button',
  editSource: 'asciidoc_editor.edit_source',
  downloadImage: 'asciidoc_editor.download_image',
  fullscreen: 'asciidoc_editor.fullscreen',
  closeFullscreen: 'asciidoc_editor.close_fullscreen',
  insertTable: 'asciidoc_editor.insert_table',
  insertCodeBlock: 'asciidoc_editor.insert_code_block',
  insertImage: 'asciidoc_editor.insert_image',
  insertLink: 'asciidoc_editor.insert_link',
  insertAdmonition: 'asciidoc_editor.insert_admonition',
  bold: 'asciidoc_editor.bold',
  italic: 'asciidoc_editor.italic',
  strikethrough: 'asciidoc_editor.strikethrough',
  code: 'asciidoc_editor.code',
  heading: 'asciidoc_editor.heading',
  bulletList: 'asciidoc_editor.bullet_list',
  orderedList: 'asciidoc_editor.ordered_list',
  blockquote: 'asciidoc_editor.blockquote',
  horizontalRule: 'asciidoc_editor.horizontal_rule',
  download: 'asciidoc_editor.download',
  loadingEditor: 'asciidoc_editor.loading_editor',
  convertingAsciiDoc: 'asciidoc_editor.converting_asciidoc',
  linesCompleted: 'asciidoc_editor.lines_completed',
  pasteDebugPanel: 'asciidoc_editor.paste_debug_panel',
  clear: 'asciidoc_editor.clear',
  type: 'asciidoc_editor.type',
  content: 'asciidoc_editor.content',
  result: 'asciidoc_editor.result',
  openHeadingMenu: 'asciidoc_editor.open_heading_menu',
  closeHeadingMenu: 'asciidoc_editor.close_heading_menu',
  openDownloadMenu: 'asciidoc_editor.open_download_menu',
  closeDownloadMenu: 'asciidoc_editor.close_download_menu',
  exportMenuTitle: 'asciidoc_editor.export_menu_title',
  exportMenuDescription: 'asciidoc_editor.export_menu_description',
  asciidocFile: 'asciidoc_editor.asciidoc_file',
  saveAsAsciiDocFile: 'asciidoc_editor.save_as_asciidoc_file',
  sampleText: 'asciidoc_editor.sample_text',
  insert: 'asciidoc_editor.insert',
  close: 'asciidoc_editor.close',
  update: 'asciidoc_editor.update',
  link: {
    open: 'asciidoc_editor.link.open',
    edit: 'asciidoc_editor.link.edit',
    linkText: 'asciidoc_editor.link.text',
    url: 'asciidoc_editor.link.url',
    enterLinkText: 'asciidoc_editor.link.enter_text',
    urlPlaceholder: 'asciidoc_editor.link.url_placeholder',
  },
  admonition: {
    note: 'asciidoc_editor.admonition.note',
    tip: 'asciidoc_editor.admonition.tip',
    important: 'asciidoc_editor.admonition.important',
    warning: 'asciidoc_editor.admonition.warning',
    caution: 'asciidoc_editor.admonition.caution',
  },
  syntaxStatus: {
    help: 'asciidoc_editor.syntax_status.help',
    selectedText: 'asciidoc_editor.syntax_status.selected_text',
    asciidocSyntax: 'asciidoc_editor.syntax_status.asciidoc_syntax',
    styles: 'asciidoc_editor.syntax_status.styles',
    nodeType: 'asciidoc_editor.syntax_status.node_type',
  },
  tableToolbar: {
    confirmDeleteTable: 'asciidoc_editor.table_toolbar.confirm_delete_table',
    insertRowAbove: 'asciidoc_editor.table_toolbar.insert_row_above',
    insertRowBelow: 'asciidoc_editor.table_toolbar.insert_row_below',
    deleteRow: 'asciidoc_editor.table_toolbar.delete_row',
    insertColumnLeft: 'asciidoc_editor.table_toolbar.insert_column_left',
    insertColumnRight: 'asciidoc_editor.table_toolbar.insert_column_right',
    deleteColumn: 'asciidoc_editor.table_toolbar.delete_column',
    mergeCells: 'asciidoc_editor.table_toolbar.merge_cells',
    splitCell: 'asciidoc_editor.table_toolbar.split_cell',
    toggleHeaderRow: 'asciidoc_editor.table_toolbar.toggle_header_row',
    toggleHeaderColumn: 'asciidoc_editor.table_toolbar.toggle_header_column',
    deleteTable: 'asciidoc_editor.table_toolbar.delete_table',
    headerRow: 'asciidoc_editor.table_toolbar.header_row',
    headerColumn: 'asciidoc_editor.table_toolbar.header_column',
  },
  tableEdgeControls: {
    addRowAbove: 'asciidoc_editor.table_edge_controls.add_row_above',
    addRowBelow: 'asciidoc_editor.table_edge_controls.add_row_below',
    addColumnLeft: 'asciidoc_editor.table_edge_controls.add_column_left',
    addColumnRight: 'asciidoc_editor.table_edge_controls.add_column_right',
  },
  table: {
    rowOperations: 'asciidoc_editor.table.row_operations',
    addRowAbove: 'asciidoc_editor.table.add_row_above',
    addRowBelow: 'asciidoc_editor.table.add_row_below',
    deleteRow: 'asciidoc_editor.table.delete_row',
    columnOperations: 'asciidoc_editor.table.column_operations',
    addColumnLeft: 'asciidoc_editor.table.add_column_left',
    addColumnRight: 'asciidoc_editor.table.add_column_right',
    deleteColumn: 'asciidoc_editor.table.delete_column',
    deleteTable: 'asciidoc_editor.table.delete_table',
    cancel: 'asciidoc_editor.table.cancel',
  },
  emoji: {
    button: 'asciidoc_editor.emoji.button',
    pickerTitle: 'asciidoc_editor.emoji.picker_title',
    searchPlaceholder: 'asciidoc_editor.emoji.search_placeholder',
    recentlyUsed: 'asciidoc_editor.emoji.recently_used',
    clearRecent: 'asciidoc_editor.emoji.clear_recent',
    noResults: 'asciidoc_editor.emoji.no_results',
    categories: {
      smileys: 'asciidoc_editor.emoji.categories.smileys',
      people: 'asciidoc_editor.emoji.categories.people',
      animals: 'asciidoc_editor.emoji.categories.animals',
      food: 'asciidoc_editor.emoji.categories.food',
      activities: 'asciidoc_editor.emoji.categories.activities',
      travel: 'asciidoc_editor.emoji.categories.travel',
      objects: 'asciidoc_editor.emoji.categories.objects',
      symbols: 'asciidoc_editor.emoji.categories.symbols',
      flags: 'asciidoc_editor.emoji.categories.flags',
    },
  },
  imageToolbar: {
    alignLeft: 'asciidoc_editor.image_toolbar.align_left',
    alignCenter: 'asciidoc_editor.image_toolbar.align_center',
    alignRight: 'asciidoc_editor.image_toolbar.align_right',
    floatLeft: 'asciidoc_editor.image_toolbar.float_left',
    floatRight: 'asciidoc_editor.image_toolbar.float_right',
    sizeSmall: 'asciidoc_editor.image_toolbar.size_small',
    sizeMedium: 'asciidoc_editor.image_toolbar.size_medium',
    sizeLarge: 'asciidoc_editor.image_toolbar.size_large',
    delete: 'asciidoc_editor.image_toolbar.delete',
  },
  image: {
    button: 'asciidoc_editor.image.button',
    pickerTitle: 'asciidoc_editor.image.picker_title',
    urlLabel: 'asciidoc_editor.image.url_label',
    urlPlaceholder: 'asciidoc_editor.image.url_placeholder',
    altLabel: 'asciidoc_editor.image.alt_label',
    altPlaceholder: 'asciidoc_editor.image.alt_placeholder',
    insert: 'asciidoc_editor.image.insert',
    chooseFile: 'asciidoc_editor.image.choose_file',
  },
} as const;

type NestedValues<T> = T extends string
  ? T
  : T extends Record<string, unknown>
    ? { [K in keyof T]: NestedValues<T[K]> }[keyof T]
    : never;

export type I18nKey = NestedValues<typeof I18N_KEYS>;

/**
 * Emoji data structure
 */
export interface IEmoji {
  /** Emoji character (e.g., "😀") */
  char: string;
  /** English name for search and accessibility (e.g., "grinning face") */
  name: string;
  /** Search keywords (e.g., ["happy", "smile"]) */
  keywords: string[];
  /** Category ID */
  category: EmojiCategory;
}

export type EmojiCategory =
  | 'smileys'
  | 'people'
  | 'animals'
  | 'food'
  | 'activities'
  | 'travel'
  | 'objects'
  | 'symbols'
  | 'flags';

/**
 * Category metadata for display
 */
export interface IEmojiCategoryMeta {
  id: EmojiCategory;
  icon: string; // Representative emoji
  i18nKey: string; // I18N key for category name
}

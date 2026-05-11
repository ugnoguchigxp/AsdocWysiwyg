import { useEffect, useRef, useState } from 'react';

import {
  AsdocEditor,
  type IAsdocEditorRef,
  type ISelectionInfo,
  type ToolbarMode,
} from 'asdoc-wysiwyg';
import 'asdoc-wysiwyg/style.css';

type ExportFormat = 'html' | 'pdf' | 'epub';

type ExportCapabilities = Record<ExportFormat, boolean>;

const INCLUDE_MAP = {
  'partials/common-note.adoc': `NOTE: This note is expanded from include::partials/common-note.adoc[].

Use this area to verify include expansion behavior in the editor.`,
} as const;

const INITIAL_CONTENT = `== Asdoc WYSIWYG Comprehensive Sample

このサンプルは、現時点で実装済みの主要機能をまとめて確認するための内容です。

=== Inline Formatting

通常テキスト / *太字* / _斜体_ / +inline code+ / [line-through]#取り消し線#

リンク: link:https://asciidoctor.org[Asciidoctor]

=== Headings and Lists

==== Bullet List

* Primary item
* Second item
** Nested bullet
*** Deep nested bullet

==== Ordered List

. Step 1
. Step 2
.. Sub-step 2.1
.. Sub-step 2.2
. Step 3

=== Blockquote

____
AsciiDoc is a text document format for writing notes, documentation, and books.
It works well with plain text workflows.
____

'''

=== Admonitions

NOTE: This is an inline note admonition.
TIP: Toolbar can insert block-style admonitions as well.

[WARNING]
====
This warning block keeps multi-line content.
Use this area to confirm block admonition roundtrip behavior.
====

=== Code Blocks

[source,ts]
----
type User = { id: string; name: string };

const users: User[] = [{ id: "u1", name: "Ada" }];
console.log(users.map((u) => u.name).join(", "));
----

----
Plain code block without language.
Line 2
----

=== Tables

==== Basic Table (single-line rows)

|===
| Feature | Support | Notes
| WYSIWYG | Yes | Editing in TipTap
| AsciiDoc Export | Yes | getAsciiDoc()
|===

==== Header/Table Attributes (one cell per line)

[cols="3*",options="header"]
|===
| Key
| Value
| Description

| toolbarMode
| fixed/hidden/floating
| Switch toolbar behavior.

| finalizeImages
| ref API
| Replaces blob URLs with uploaded URLs.

| table cell with separator
| A\\|B
| Escaped cell separator sample.
|===

=== Images

image::https://images.unsplash.com/photo-1518770660439-4636190af475?w=1200&q=80[Chip close-up]

[width=55%,align=left]
image::https://images.unsplash.com/photo-1469474968028-56623f02e42e?w=1200&q=80[Landscape,width=100%,float=right]

=== Includes and Conditionals

ifdef::backend-html5[]
include::partials/common-note.adoc[]
endif::backend-html5[]

ifndef::backend-pdf[]
This line is rendered because backend-pdf is not set.
endif::backend-pdf[]
`;

function App() {
  const [content, setContent] = useState<string>(INITIAL_CONTENT);
  const [isEditable, setIsEditable] = useState(true);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const [toolbarMode, setToolbarMode] = useState<ToolbarMode>('fixed');
  const [enableImage, setEnableImage] = useState(true);
  const [enableTable, setEnableTable] = useState(true);
  const [enableCodeBlock, setEnableCodeBlock] = useState(true);
  const [enableLink, setEnableLink] = useState(true);
  const [showSyntaxStatus, setShowSyntaxStatus] = useState(true);
  const [showPasteDebug, setShowPasteDebug] = useState(false);
  const [editorReady, setEditorReady] = useState(false);
  const [pendingFilesCount, setPendingFilesCount] = useState(0);
  const [selectionInfo, setSelectionInfo] = useState<ISelectionInfo | null>(null);
  const [finalizeMessage, setFinalizeMessage] = useState('Not finalized yet');
  const [isFinalizing, setIsFinalizing] = useState(false);
  const [isExporting, setIsExporting] = useState<ExportFormat | null>(null);
  const [exportStatus, setExportStatus] = useState('No export executed yet');
  const [exportCapabilities, setExportCapabilities] = useState<ExportCapabilities>({
    html: false,
    pdf: false,
    epub: false,
  });

  const editorRef = useRef<IAsdocEditorRef>(null);

  useEffect(() => {
    if (theme === 'dark') {
      document.documentElement.classList.add('dark');
      document.documentElement.setAttribute('data-theme', 'dark');
      return;
    }
    document.documentElement.classList.remove('dark');
    document.documentElement.setAttribute('data-theme', 'light');
  }, [theme]);

  useEffect(() => {
    const fetchCapabilities = async () => {
      try {
        const response = await fetch('/api/asciidoc/capabilities');
        if (!response.ok) {
          throw new Error(`Capability API failed: ${response.status}`);
        }
        const data = (await response.json()) as ExportCapabilities;
        setExportCapabilities({
          html: !!data.html,
          pdf: !!data.pdf,
          epub: !!data.epub,
        });
      } catch (error) {
        const message = error instanceof Error ? error.message : String(error);
        setExportStatus(`Capability check failed: ${message}`);
      }
    };
    fetchCapabilities();
  }, []);

  const refreshPendingFiles = () => {
    const count = editorRef.current?.getPendingFiles().size ?? 0;
    setPendingFilesCount(count);
  };

  const finalizeImages = async () => {
    if (!editorRef.current) return;
    setIsFinalizing(true);
    setFinalizeMessage('Finalizing pending images...');

    try {
      const uploadedUrls: string[] = [];
      const asciidoc = await editorRef.current.finalizeImages(async (file) => {
        const safeName = encodeURIComponent(file.name.replace(/\s+/g, '-').toLowerCase());
        const url = `https://cdn.example.local/${Date.now()}-${safeName}`;
        uploadedUrls.push(url);
        return url;
      });

      setContent(asciidoc);
      setFinalizeMessage(
        uploadedUrls.length > 0
          ? `Finalized ${uploadedUrls.length} image(s)`
          : 'No pending image found',
      );
      refreshPendingFiles();
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setFinalizeMessage(`Finalize failed: ${message}`);
    } finally {
      setIsFinalizing(false);
    }
  };

  const downloadAsciiDoc = () => {
    const asciidoc = editorRef.current ? editorRef.current.getAsciiDoc() : content;
    const blob = new Blob([asciidoc], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'document.adoc';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  const exportViaAsciidoctor = async (format: ExportFormat) => {
    const asciidoc = editorRef.current ? editorRef.current.getAsciiDoc() : content;
    setIsExporting(format);
    setExportStatus(`Exporting ${format.toUpperCase()}...`);

    try {
      const response = await fetch('/api/asciidoc/export', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          format,
          content: asciidoc,
        }),
      });

      if (!response.ok) {
        const payload = (await response.json()) as { message?: string };
        throw new Error(payload.message ?? `Export failed (${response.status})`);
      }

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `document.${format}`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      URL.revokeObjectURL(url);

      setExportStatus(`${format.toUpperCase()} export completed`);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      setExportStatus(`${format.toUpperCase()} export failed: ${message}`);
    } finally {
      setIsExporting(null);
    }
  };

  return (
    <div
      className={`min-h-screen transition-colors duration-200 ${theme === 'dark' ? 'bg-slate-900 text-slate-100' : 'bg-slate-50 text-slate-900'}`}
    >
      <header
        className={`border-b transition-colors duration-200 ${theme === 'dark' ? 'bg-slate-800 border-slate-700' : 'bg-white border-slate-200'}`}
      >
        <div className="max-w-7xl mx-auto px-4 py-4 flex flex-wrap items-center gap-3">
          <h1 className="text-lg font-semibold">Asdoc WYSIWYG Feature Demo</h1>
          <button
            type="button"
            className="px-3 py-1 text-sm rounded border border-border bg-background"
            onClick={() => setTheme((prev) => (prev === 'light' ? 'dark' : 'light'))}
          >
            Theme: {theme}
          </button>
          <button
            type="button"
            className="px-3 py-1 text-sm rounded border border-border bg-background"
            onClick={() => setContent(INITIAL_CONTENT)}
          >
            Reset Content
          </button>
        </div>
      </header>

      <main className="max-w-7xl mx-auto px-4 py-6 flex flex-col gap-4">
        <section className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={isEditable}
              onChange={(e) => setIsEditable(e.target.checked)}
            />
            Editable
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enableImage}
              onChange={(e) => setEnableImage(e.target.checked)}
            />
            enableImage
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enableTable}
              onChange={(e) => setEnableTable(e.target.checked)}
            />
            enableTable
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enableCodeBlock}
              onChange={(e) => setEnableCodeBlock(e.target.checked)}
            />
            enableCodeBlock
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={enableLink}
              onChange={(e) => setEnableLink(e.target.checked)}
            />
            enableLink
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showSyntaxStatus}
              onChange={(e) => setShowSyntaxStatus(e.target.checked)}
            />
            showSyntaxStatus
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={showPasteDebug}
              onChange={(e) => setShowPasteDebug(e.target.checked)}
            />
            showPasteDebug
          </label>
          <label className="flex items-center gap-2 text-sm">
            <span>toolbarMode</span>
            <select
              value={toolbarMode}
              onChange={(e) => setToolbarMode(e.target.value as ToolbarMode)}
              className="px-2 py-1 rounded border border-border bg-background"
            >
              <option value="fixed">fixed</option>
              <option value="hidden">hidden</option>
              <option value="floating">floating</option>
            </select>
          </label>
        </section>

        <section className="rounded-xl border border-border bg-background p-3">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              className="px-3 py-1.5 text-sm rounded border border-border bg-background"
              onClick={downloadAsciiDoc}
            >
              Download .adoc
            </button>
            <button
              type="button"
              className="px-3 py-1.5 text-sm rounded border border-border bg-background disabled:opacity-50"
              onClick={() => exportViaAsciidoctor('html')}
              disabled={isExporting !== null || !exportCapabilities.html}
            >
              {isExporting === 'html' ? 'Exporting HTML...' : 'Export HTML'}
            </button>
            <button
              type="button"
              className="px-3 py-1.5 text-sm rounded border border-border bg-background disabled:opacity-50"
              onClick={() => exportViaAsciidoctor('pdf')}
              disabled={isExporting !== null || !exportCapabilities.pdf}
            >
              {isExporting === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
            </button>
            <button
              type="button"
              className="px-3 py-1.5 text-sm rounded border border-border bg-background disabled:opacity-50"
              onClick={() => exportViaAsciidoctor('epub')}
              disabled={isExporting !== null || !exportCapabilities.epub}
            >
              {isExporting === 'epub' ? 'Exporting EPUB...' : 'Export EPUB'}
            </button>
          </div>
          <div className="mt-2 text-xs text-slate-500">
            {`HTML:${exportCapabilities.html ? 'ready' : 'unavailable'} / PDF:${exportCapabilities.pdf ? 'ready' : 'unavailable'} / EPUB:${exportCapabilities.epub ? 'ready' : 'unavailable'}`}
          </div>
          <div className="text-xs text-slate-500">{exportStatus}</div>
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="min-h-[560px] rounded-xl border border-border bg-background overflow-visible">
            <AsdocEditor
              ref={editorRef}
              value={content}
              onChange={setContent}
              editable={isEditable}
              toolbarMode={toolbarMode}
              enableImage={enableImage}
              enableTable={enableTable}
              enableCodeBlock={enableCodeBlock}
              enableLink={enableLink}
              showSyntaxStatus={showSyntaxStatus}
              showPasteDebug={showPasteDebug}
              showDownloadButton={true}
              autoHeight={true}
              enableVerticalScroll={false}
              publicImagePathPrefix="/images"
              includeMap={INCLUDE_MAP}
              onSelectionChange={setSelectionInfo}
              onEditorReady={() => {
                setEditorReady(true);
                refreshPendingFiles();
              }}
              onImageSourceSelect={async (file) => URL.createObjectURL(file)}
              className="h-full"
            />
          </div>

          <aside className="rounded-xl border border-border bg-background p-4 space-y-4">
            <div className="space-y-1 text-sm">
              <div>Editor ready: {editorReady ? 'yes' : 'no'}</div>
              <div>Pending files: {pendingFilesCount}</div>
              <div>Selection node: {selectionInfo?.nodeType ?? 'none'}</div>
              <div>Selection syntax: {selectionInfo?.asciidocSyntax ?? 'none'}</div>
              <div>HTML export: {exportCapabilities.html ? 'ready' : 'unavailable'}</div>
              <div>PDF export: {exportCapabilities.pdf ? 'ready' : 'unavailable'}</div>
              <div>EPUB export: {exportCapabilities.epub ? 'ready' : 'unavailable'}</div>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                className="px-3 py-1.5 text-sm rounded border border-border bg-background"
                onClick={refreshPendingFiles}
              >
                Refresh Pending
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-sm rounded border border-border bg-background"
                onClick={finalizeImages}
                disabled={isFinalizing}
              >
                {isFinalizing ? 'Finalizing...' : 'Finalize Images'}
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-sm rounded border border-border bg-background"
                onClick={downloadAsciiDoc}
              >
                Download .adoc
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-sm rounded border border-border bg-background"
                onClick={() =>
                  navigator.clipboard.writeText(editorRef.current?.getAsciiDoc() ?? content)
                }
              >
                Copy Source
              </button>
            </div>

            <div className="grid grid-cols-1 gap-2">
              <button
                type="button"
                className="px-3 py-1.5 text-sm rounded border border-border bg-background disabled:opacity-50"
                onClick={() => exportViaAsciidoctor('html')}
                disabled={isExporting !== null}
              >
                {isExporting === 'html' ? 'Exporting HTML...' : 'Export HTML'}
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-sm rounded border border-border bg-background disabled:opacity-50"
                onClick={() => exportViaAsciidoctor('pdf')}
                disabled={isExporting !== null}
              >
                {isExporting === 'pdf' ? 'Exporting PDF...' : 'Export PDF'}
              </button>
              <button
                type="button"
                className="px-3 py-1.5 text-sm rounded border border-border bg-background disabled:opacity-50"
                onClick={() => exportViaAsciidoctor('epub')}
                disabled={isExporting !== null}
              >
                {isExporting === 'epub' ? 'Exporting EPUB...' : 'Export EPUB'}
              </button>
            </div>

            <p className="text-xs text-slate-500">{finalizeMessage}</p>
            <p className="text-xs text-slate-500">{exportStatus}</p>

            <pre className="text-sm leading-6 whitespace-pre-wrap rounded border border-border bg-slate-50/40 dark:bg-slate-800/40 p-3 max-h-[360px] overflow-auto">
              {editorRef.current ? editorRef.current.getAsciiDoc() : content}
            </pre>
          </aside>
        </section>
      </main>
    </div>
  );
}

export default App;

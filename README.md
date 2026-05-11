# asdoc-wysiwyg

Lightweight AsciiDoc WYSIWYG editor for React, powered by TipTap.

## Install

```bash
pnpm add asdoc-wysiwyg tailwindcss@^4
```

## Quick Start

```tsx
import { useRef, useState } from 'react';
import { AsdocEditor, type IAsdocEditorRef } from 'asdoc-wysiwyg';
import 'asdoc-wysiwyg/dist/bundle.css';

export function App() {
  const [content, setContent] = useState('== Title\n\nHello AsciiDoc');
  const editorRef = useRef<IAsdocEditorRef>(null);

  return (
    <AsdocEditor
      ref={editorRef}
      value={content}
      onChange={setContent}
      showDownloadButton
      downloadFilename="document.adoc"
    />
  );
}
```

## Public API

- `AsdocEditor`
- `AsdocToolbar`
- `AsdocSyntaxStatus`
- `IAsdocEditorProps`
- `IAsdocEditorRef`

`IAsdocEditorRef`:

- `getAsciiDoc(): string`
- `getPendingFiles(): Map<string, File>`
- `finalizeImages(uploadFn): Promise<string>`

## Props (main)

- `value?: string`
- `onChange?: (asciidoc: string) => void`
- `editable?: boolean`
- `toolbarMode?: 'fixed' | 'hidden' | 'floating'`
- `showDownloadButton?: boolean`
- `downloadFilename?: string` (`document.adoc` by default)
- `onImageSourceSelect?: (file: File) => string | Promise<string>`
- `publicImagePathPrefix?: string`

## Development

Package manager is `pnpm`. Runtime scripts keep using Bun where configured.

```bash
pnpm install
pnpm run verify
pnpm run build
```

`verify` runs:

1. `typecheck`
2. `lint`
3. `format:check`
4. `test`

## Example Export Features

The `example` app includes export buttons for `HTML`, `PDF`, and `EPUB`.

- HTML export uses `asciidoctor`
- PDF export uses `asciidoctor-pdf`
- EPUB export uses `asciidoctor-epub3`

These commands are checked at runtime by the Vite dev/preview server API in the example.  
If a command is missing on your machine, that format is shown as unavailable.

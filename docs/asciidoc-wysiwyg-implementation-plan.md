# asdoc-wysiwyg Implementation Plan

## 目的

`markdown-wysiwyg-editor` をベースに、保存形式を Markdown ではなく AsciiDoc にした React 向け WYSIWYG エディタ npm パッケージ `asdoc-wysiwyg` を実装する。

編集モデルは引き続き Tiptap / ProseMirror の JSON を正とし、AsciiDoc は入出力フォーマットとして扱う。公式レンダラーである Asciidoctor.js の HTML 出力をテスト oracle にして、独自変換が期待どおりの AsciiDoc 表現になっていることを検証する。

## 現在の初期状態

`/Users/y.noguchi/Code/markdownWysiwyg` を `/Users/y.noguchi/Code/asdocWysiwyg` にコピー済み。`.git` はコピー先から削除し、履歴を引き継がない完全に別のプロジェクトとして扱う。`node_modules`、`dist`、`coverage`、およびコピー時点の作業ツリー上のファイル内容は含まれる。

現在のコードは次の構造になっている。

- `src/components/MarkdownEditor.tsx`: 公開 editor component。現在は Markdown 入出力 API に結合している。
- `src/hooks/useMarkdownEditor.ts`: Tiptap extensions、paste、update、selection を初期化する中心 hook。
- `src/converters/MarkdownTipTapConverter.ts`: Markdown 文字列から Tiptap JSON への import。
- `src/converters/JsonToMarkdownConverter.ts`: Tiptap JSON から Markdown 文字列への export。
- `src/converters/markdown/*`: Markdown 用 block / inline parser。
- `src/extensions/MarkdownShortcutsExtension.ts`: Markdown 入力ショートカット。
- `src/extensions/MarkdownPasteExtension.ts`: Markdown paste 判定と変換。
- `src/converters/StaticHtmlGenerator.ts`: Markdown から Tiptap HTML を生成する SSG helper。

Tiptap editor と UI の大部分は AsciiDoc 版でも使える。主な差し替え対象は Markdown 変換層、paste 判定、入力ショートカット、公開 API 名称、パッケージ metadata である。

## 確定方針

- npm package name は `asdoc-wysiwyg` とする。
- project / repository / demo app の名称も `asdoc-wysiwyg` を基準に統一する。
- Vite library name は `AsdocWysiwyg` とする。React component / TypeScript 型は読みやすさを優先し、`AsciiDocEditor` / `IAsciiDocEditorProps` / `IAsciiDocEditorRef` とする。
- package 管理は `pnpm` に統一する。`packageManager` は `pnpm` を指し、lockfile は `pnpm-lock.yaml` を正とする。
- Bun は runtime / script execution / build utility として維持する。package の add / remove / install / lockfile 更新には使わない。
- formatter / linter は Biome に統一する。ESLint / Prettier は導入しない。
- 既存 Markdown API の後方互換は原則として維持しない。AsciiDoc 版で自然に再利用できる API だけ残し、Markdown 固有 API は削除する。
- 開発の区切りでは必ず `pnpm run verify` を実行する。

## 採用パッケージ

既存から継続利用するもの:

- `@tiptap/react`, `@tiptap/core`, `@tiptap/starter-kit`
- `@tiptap/extension-link`, `@tiptap/extension-image`
- `@tiptap/extension-table`, `@tiptap/extension-table-row`, `@tiptap/extension-table-cell`, `@tiptap/extension-table-header`
- `@tiptap/extension-code-block-lowlight`, `lowlight`
- React, Vite, Tailwind CSS v4, Vitest, jsdom, Testing Library
- Biome: formatting / linting の唯一のツールとして使う。
- pnpm: package manager と workspace 管理に使う。
- Bun: runtime / script execution / bundling 補助に使う。

追加するもの:

- `asciidoctor`: 公式 Asciidoctor.js renderer。テスト oracle と、必要に応じた static HTML generation に使う。
- `parse5`: Asciidoctor.js の HTML 出力を DOM として正規化し、属性順や空白差分に強い比較をする。

任意追加:

- `@playwright/test`: contenteditable、selection、IME、paste、undo/redo など jsdom で弱い箇所の実ブラウザ検証に使う。

`asciidoctor` は最初は `devDependencies` に置く。runtime preview / static generation API を npm package の機能として提供する段階で、通常 dependency または optional peer dependency に移すか判断する。

## Tooling / Scripts

`pnpm` を package manager としつつ、Bun runtime は維持する。scripts は次を基準に整理する。

```json
{
  "packageManager": "pnpm@<pinned-version>",
  "scripts": {
    "dev": "bun build --watch ./src/index.ts --outdir ./dist --external react --external react-dom",
    "build": "pnpm run build:js && pnpm run build:css && pnpm run build:bundle && pnpm run typecheck",
    "build:js": "vite build",
    "build:css": "cp ./src/index.css ./dist/index.css && cp ./src/theme.css ./dist/theme.css",
    "build:bundle": "bunx @tailwindcss/cli -i ./src/bundle.css -o ./dist/bundle.css",
    "typecheck": "tsc --emitDeclarationOnly --declaration --outDir dist",
    "lint": "biome check .",
    "lint:fix": "biome check --write .",
    "format": "biome format --write .",
    "format:check": "biome format .",
    "test": "vitest run",
    "verify": "pnpm run typecheck && pnpm run lint && pnpm run format:check && pnpm run test"
  }
}
```

`verify` は非破壊の確認コマンドにするため、整形は `format:check` を実行する。実際に整形する場合は `pnpm run format` を明示的に実行する。

## 基本アーキテクチャ

```text
React UI
  -> Tiptap / ProseMirror JSON
  -> JsonToAsciiDocConverter
  -> AsciiDoc string
  -> Asciidoctor.js convert()
  -> normalized HTML oracle tests
```

逆方向は段階的に対応する。

```text
AsciiDoc string
  -> AsciiDocTipTapConverter
  -> supported Tiptap JSON nodes
  -> unsupported syntax preserved as rawAsciiDocBlock
```

Markdown 版と同様に、WYSIWYG の表示 DOM を保存形式にはしない。保存形式は常に AsciiDoc 文字列とする。

## MVP 対応範囲

最初に編集可能にする構文:

- paragraph
- section heading
- bold
- italic
- inline code
- link
- bullet list
- ordered list
- blockquote
- code block
- image
- basic table
- admonition
- horizontal rule

未対応構文は壊さず `rawAsciiDocBlock` として保持する。

後回しにする構文:

- `include::[]`
- conditional directive
- attribute entry / attribute substitution の完全対応
- complex table options
- custom block / inline macro
- passthrough
- callout の完全編集 UI
- Asciidoctor extension 依存の構文

## AsciiDoc マッピング方針

### Heading

Confluence like な page title は editor 外の host app が持つ想定にする。本文 editor 内の heading は `==` から始める。

```text
heading level 1 -> == Heading
heading level 2 -> === Heading
heading level 3 -> ==== Heading
heading level 4 -> ===== Heading
heading level 5 -> ====== Heading
```

AsciiDoc の `= Title` は文書タイトルと解釈されるため、MVP では editor 内の通常 heading としては生成しない。

### Inline Marks

```text
bold        -> *text*
italic      -> _text_
code        -> +text+
strike      -> [line-through]#text#
link        -> link:https://example.com[label]
```

AsciiDoc は `*` や `_` の境界規則が Markdown と異なるため、inline export では必要に応じて unconstrained quote も検討する。

```text
bold fallback   -> **text**
italic fallback -> __text__
```

exporter では最低限次を escaping 対象にする。

- inline mark 境界の `*`, `_`, `+`, `#`
- `link:` macro の URL / label 内の `[` と `]`
- `image::` macro の target / alt 内の `[` と `]`
- table cell 内の `|`
- heading text 先頭の block marker として解釈される文字列

AsciiDoc source の期待文字列を確認する golden tests と、Asciidoctor.js の HTML を確認する oracle tests を分ける。oracle tests だけでは source escaping の意図を固定できないため、exporter の単体テストでは source 文字列も検証する。

### Lists

```text
bullet list  -> * item
ordered list -> . item
nested list  -> ** item / .. item
```

既存 Markdown 版は indent ベースの list export になっているため、AsciiDoc 版では marker repetition ベースに変更する。

### Code Block

```text
[source,ts]
----
const value = 1
----
```

language が無い場合は plain listing block にする。

```text
----
plain text
----
```

### Quote

MVP では blockquote を quote block として出す。

```text
____
quoted text
____
```

単一段落の短い引用を `"` 構文に寄せる最適化は後回しにする。

### Horizontal Rule

Tiptap の `horizontalRule` は AsciiDoc の thematic break として出す。

```text
'''
```

### Image

```text
image::path/to/image.png[Alt text]
```

既存の画像 upload / pending blob URL 管理は流用する。ただし finalize 時の置換対象は Markdown の `![alt](blob:...)` ではなく AsciiDoc の `image::blob:...[alt]` に変更する。

### Table

MVP はヘッダー行ありの basic table に限定する。

```text
|===
| Header 1 | Header 2

| Cell 1
| Cell 2
|===
```

Tiptap table のセル内 content は最初は inline text に平坦化する。複数段落、nested list、complex cell は raw fallback または後続フェーズで対応する。

### Admonition

短い単一段落は paragraph-like admonition として出す。

```text
NOTE: text
```

複数ブロックを持つ場合は delimited block にする。

```text
[NOTE]
====
text
====
```

Tiptap 側には `admonition` node を追加する。

### Raw AsciiDoc

対応できない構文は `rawAsciiDocBlock` node として保持する。

```json
{
  "type": "rawAsciiDocBlock",
  "attrs": {
    "source": "include::partial.adoc[]"
  }
}
```

WYSIWYG 上では編集可能な pre-like block として表示し、export では `source` をそのまま出す。

## 実装フェーズ

### Phase 0: baseline / tooling 整備

対象:

- `package.json`
- `pnpm-lock.yaml`
- `package-lock.json`
- `bun.lock`
- `biome.json`
- `src/components/MarkdownEditor.tsx`

作業:

- package manager を `pnpm` に切り替える。
- `pnpm-lock.yaml` を生成し、`package-lock.json` と `bun.lock` は削除する。
- `@biomejs/biome` と `biome.json` を formatter / linter の正として維持する。
- `verify` script を追加する。
- 現行コピーの baseline として `typecheck` を通す。現時点で `src/components/MarkdownEditor.tsx` の image attrs spread が `TS2698` を起こすため、AsciiDoc 化の前に修正する。

合格条件:

```bash
pnpm run verify
```

### Phase 1: パッケージ名と公開 API の切り替え

対象:

- `package.json`
- `vite.config.ts`
- `vitest.config.ts`
- `src/index.ts`
- `README.md`
- `src/types/index.ts`
- `src/i18n/I18nContext.tsx`
- `example/package.json`
- `example/vite.config.ts`
- `example/tsconfig.json`

作業:

- package name を `asdoc-wysiwyg` に変更する。
- project / demo / docs の表示名を `asdoc-wysiwyg` に統一する。
- Vite library name を `AsdocWysiwyg` に変更する。
- import alias を `asdoc-wysiwyg` に変更する。
- `MarkdownEditor` を `AsciiDocEditor` に改名する。
- `IMarkdownEditorProps` / `IMarkdownEditorRef` を `IAsciiDocEditorProps` / `IAsciiDocEditorRef` に改名する。
- `value` / `onChange` は維持しつつ、説明を AsciiDoc content に変更する。
- 後方互換用の `onMarkdownChange`, `getMarkdown`, `downloadFilename = document.md` は残さず削除する。
- `downloadFilename` の default は `document.adoc` にする。

API 方針:

- 残す: `value`, `onChange`, `editable`, `className`, `style`, `toolbarMode`, `enableImage`, `enableTable`, `enableCodeBlock`, `enableLink`, `publicImagePathPrefix`, `onContentChange`, `onSelectionChange`, `onEditorReady`, `onImageSourceSelect`, `supportedLanguages`, `showDownloadButton`, `downloadFilename`, `getPendingFiles`, `finalizeImages`
- 追加する: `getAsciiDoc`
- 削除する: `initialContent`, `onMarkdownChange`, `getMarkdown`, `MarkdownEditor` export, `MarkdownToolbar` export, `MarkdownSyntaxStatus` export, `JsonToMarkdownConverter` export, `MarkdownTipTapConverter` export, `MarkdownExportOptions`, `referenceStyleLinks`, `enableMermaid`, `mermaidLib`, Markdown paste / insertion public naming, deprecated `showToolbar`
- 内部実装で一時的に Markdown 名称のファイルが残る場合でも、公開 export と README からは削除する。

初期 API:

```ts
export interface IAsciiDocEditorProps {
  value?: string;
  onChange?: (asciidoc: string) => void;
  editable?: boolean;
  className?: string;
  style?: React.CSSProperties;
  toolbarMode?: ToolbarMode;
  enableImage?: boolean;
  enableTable?: boolean;
  enableCodeBlock?: boolean;
  enableLink?: boolean;
  publicImagePathPrefix?: string;
  onContentChange?: (content: JSONContent) => void;
  onSelectionChange?: (selectionInfo: ISelectionInfo | null) => void;
  onEditorReady?: (editor: Editor) => void;
  onImageSourceSelect?: (file: File) => string | Promise<string>;
  supportedLanguages?: ILanguageOption[];
  showDownloadButton?: boolean;
  downloadFilename?: string;
}
```

```ts
export interface IAsciiDocEditorRef {
  getAsciiDoc: () => string;
  getPendingFiles: () => Map<string, File>;
  finalizeImages: (uploadFn: (file: File) => Promise<string>) => Promise<string>;
}
```

### Phase 2: Exporter 実装

対象:

- `src/converters/JsonToAsciiDocConverter.ts`
- `src/converters/JsonToAsciiDocConverter.test.ts`

作業:

- `JsonToMarkdownConverter` をベースに `JsonToAsciiDocConverter` を作る。
- heading/list/code/image/link/table の生成構文を AsciiDoc に変更する。
- unsupported node は warning しつつ children を処理する。
- `rawAsciiDocBlock` は attrs.source をそのまま返す。
- exporter escaping の golden source tests を追加する。
- `downloadAsAsciiDoc` を実装し、拡張子を `.adoc` にする。

このフェーズの合格条件:

- Tiptap JSON fixtures から期待 AsciiDoc が出る。
- 既存 Markdown 構文が export に混ざらない。
- escaping が期待 AsciiDoc source として固定されている。

### Phase 3: Asciidoctor oracle test harness

対象:

- `src/test-utils/asciidoctorOracle.ts`
- `src/test-utils/htmlNormalize.ts`
- `src/converters/AsciiDocOracleRenderer.test.ts`

作業:

- `asciidoctor` で `processor.convert(asciidoc)` を実行する helper を作る。
- `safe`, `doctype`, `header_footer` など Asciidoctor convert options を固定する。
- `parse5` で HTML を parse / serialize し、比較しやすい形に正規化する。
- fixture ごとに `JsonToAsciiDocConverter -> Asciidoctor HTML` を確認する。

比較対象は AsciiDoc source の文字列一致ではなく、公式 renderer の HTML 一致を基本にする。

### Phase 4: AsciiDoc node schema / Importer 実装

対象:

- `src/extensions/AdmonitionExtension.tsx`
- `src/extensions/RawAsciiDocBlockExtension.tsx`
- `src/converters/AsciiDocTipTapConverter.ts`
- `src/converters/asciidoc/BlockExtractor.ts`
- `src/converters/asciidoc/BlockParser.ts`
- `src/converters/asciidoc/InlineParser.ts`
- `src/converters/AsciiDocTipTapConverter.test.ts`

作業:

- importer が返す可能性のある `admonition` と `rawAsciiDocBlock` を先に Tiptap schema として登録する。
- `admonition` node の type は `NOTE | TIP | IMPORTANT | WARNING | CAUTION` とする。
- `rawAsciiDocBlock` node は `attrs.source` を持つ pre-like block とする。
- Markdown 版の parser 構成を踏襲して AsciiDoc 版を作る。
- 処理順序は code/listing block、table、admonition、raw block、通常 block、inline の順にする。
- 未対応 block は `rawAsciiDocBlock` に落とす。
- `asciidocToTipTapJson()` と `tipTapJsonToAsciiDoc()` を公開する。

この時点では Asciidoctor AST から直接 import しない。理由は、source preservation と unsupported fallback の制御が難しくなるため。MVP では line-oriented parser の方が実装範囲を制御しやすい。

### Phase 5: Editor hook / paste / shortcut の AsciiDoc 化

対象:

- `src/hooks/useAsciiDocEditor.ts`
- `src/hooks/useAsciiDocInsertion.ts`
- `src/extensions/AsciiDocPasteExtension.ts`
- `src/extensions/AsciiDocShortcutsExtension.ts`
- `src/utils/pasteHandler.ts`

作業:

- update / blur で `JsonToAsciiDocConverter.convertToAsciiDoc()` を呼ぶ。
- 初期 `value` は `AsciiDocTipTapConverter.asciidocToTipTapJson()` で Tiptap JSON にする。
- paste detection を AsciiDoc pattern に変える。
- shortcut を AsciiDoc に変える。

入力ショートカット:

```text
==<space>      -> heading level 1
===<space>     -> heading level 2
*<space>       -> bullet list
.<space>       -> ordered list
NOTE:<space>   -> admonition NOTE
----<space>    -> code block
```

### Phase 6: UI 名称と feature 調整

対象:

- `src/components/AsciiDocEditor.tsx`
- `src/components/AsciiDocToolbar.tsx`
- `src/components/AsciiDocSyntaxStatus.tsx`
- `src/components/toolbar/DownloadMenu.tsx`
- `src/components/ImagePicker.tsx`

作業:

- visible text と i18n key は AsciiDoc 向けに変更する。
- toolbar の handler 名を `onInsertAsciiDoc` にする。
- image picker の出力を `image::src[alt]` にする。
- code block insertion を `[source]\n----\n\n----` にする。
- blockquote insertion を `____\n\n____` にする。
- Mermaid は MVP では disabled にし、後続で `[source,mermaid]` として扱うか決める。

### Phase 7: Admonition / raw block node

対象:

- `src/components/AdmonitionToolbar.tsx` または toolbar menu

作業:

- Phase 4 で作成した `admonition` / `rawAsciiDocBlock` node の WYSIWYG 表示を整える。
- `admonition` は border + label のブロックとして表示する。
- `rawAsciiDocBlock` は unsupported syntax をそのまま編集できる pre-like block として表示する。
- toolbar menu から admonition を挿入できるようにする。

### Phase 8: Static HTML generation

対象:

- `src/converters/StaticHtmlGenerator.ts`

作業:

- Markdown 版の Tiptap HTML generation を廃止または別名化する。
- AsciiDoc 版では `asciidoctor.convert(asciidoc)` を使う。
- package runtime に含める場合は bundle size と dependency placement を再評価する。

## テスト戦略

### Unit tests

- JSON -> AsciiDoc exporter
- AsciiDoc -> JSON importer
- inline parser
- block parser
- image finalize
- paste detection
- shortcut input rules

### Oracle tests

fixture 例:

- `basic-document.adoc`
- `headings.adoc`
- `inline-marks.adoc`
- `lists.adoc`
- `code-blocks.adoc`
- `links-and-images.adoc`
- `tables.adoc`
- `admonitions.adoc`
- `unsupported-raw-blocks.adoc`

各 fixture で確認すること:

```text
input Tiptap JSON
  -> exported AsciiDoc
  -> Asciidoctor HTML
  -> normalized HTML
  -> expected normalized HTML
```

import を含む roundtrip:

```text
input AsciiDoc
  -> Tiptap JSON
  -> exported AsciiDoc
  -> Asciidoctor HTML
  -> original Asciidoctor HTML と一致
```

### Integration tests

- `AsciiDocEditor` に `value` を渡すと WYSIWYG 表示される。
- ユーザー操作後に `onChange` が AsciiDoc を返す。
- toolbar で heading/list/code/image/table/admonition が挿入できる。
- image paste 後、`finalizeImages()` が blob URL を server URL に置換する。

### Browser tests

Playwright を導入する場合のみ実施:

- selection toolbar
- paste
- IME composition
- undo / redo
- table resize
- image toolbar

## 品質ゲート

各フェーズの区切りでは必ず一括 verify を実行する。

```bash
pnpm run verify
```

`verify` は次を順番に実行する。

```bash
pnpm run typecheck
pnpm run lint
pnpm run format:check
pnpm run test
```

大きな API 変更後は追加で `pnpm run build` を実行する。

Oracle tests 追加後は、fixture HTML の差分を必ず確認する。

## リスクと対策

### AsciiDoc の lossless import は重い

AsciiDoc は属性、macro、include、条件分岐、extension 依存構文が多く、完全な WYSIWYG AST に落とすのは高コスト。MVP では supported nodes と `rawAsciiDocBlock` を明確に分ける。

### Asciidoctor AST は source preservation に向かない可能性がある

公式 renderer は oracle として使う。importer はまず独自の constrained parser にする。必要になった段階で Asciidoctor `load()` の AST を補助的に使う。

### Tiptap table と AsciiDoc table の表現差

Tiptap table は ProseMirror table model、AsciiDoc table は delimiter / cell operator / options を持つ。MVP は basic table に限定し、complex table は raw fallback にする。

### 既存 Markdown 名称が広範囲に残る

最初の実装では package と public API の名称を優先して変える。内部ファイル名の完全 rename は差分が大きくなるため、Phase 1 で公開面、Phase 5 以降で内部名を段階的に整理する。

## 推奨実装順

1. Phase 0 で pnpm / Biome / verify と typecheck baseline を整える。
2. package metadata と public API 名称を `asdoc-wysiwyg` / AsciiDoc に変える。
3. Markdown 互換 API を削除し、残すべき generic API だけ公開する。
4. `JsonToAsciiDocConverter` を作り、JSON -> AsciiDoc export を先に安定させる。
5. Asciidoctor oracle test harness を作る。
6. `admonition` / `rawAsciiDocBlock` schema を追加する。
7. `AsciiDocTipTapConverter` を作り、初期 value / paste / insert を AsciiDoc import に接続する。
8. editor update / blur / download / image finalize を AsciiDoc export に接続する。
9. README と demo app を AsciiDoc 用に更新する。

最初の到達点は「WYSIWYG で作成した文書を AsciiDoc として出力し、その AsciiDoc を Asciidoctor.js でレンダーした HTML が期待結果と一致する」状態にする。

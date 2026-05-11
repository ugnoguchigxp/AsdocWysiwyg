<p align="center">
  <strong>asdoc-wysiwyg</strong>
</p>

<p align="center">
  <a href="https://tiptap.dev">TipTap</a> / ProseMirror をベースにした、React 向けのフル機能 AsciiDoc WYSIWYG エディタコンポーネント。
</p>

<p align="center">
  <a href="https://www.npmjs.com/package/asdoc-wysiwyg"><img src="https://img.shields.io/npm/v/asdoc-wysiwyg?color=blue" alt="npm version" /></a>
  <a href="https://github.com/ugnoguchigxp/asdocWysiwyg/blob/master/LICENSE"><img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/react-%3E%3D19-blue" alt="React >=19" />
  <img src="https://img.shields.io/badge/TypeScript-strict-blue" alt="TypeScript" />
</p>

---

![Editor screenshot](assets/example.png)

## Why asdoc-wysiwyg?

AsciiDoc は強力なドキュメント記述言語ですが、Web 向けの扱いやすい WYSIWYG エディタが不足していました。**asdoc-wysiwyg** はそのギャップを埋めます：

- **真の WYSIWYG** — 保存形式は純粋な AsciiDoc のまま、リッチなコンテンツを視覚的に編集。
- **双方向変換** — AsciiDoc → TipTap JSON → AsciiDoc の変換をサポート。Asciidoctor.js を使用した oracle テストにより、変換の忠実性を検証済み。
- **未サポート構文の保持** — エディタがネイティブで対応していない構文（`include::`、条件分岐など）は `rawAsciiDocBlock` ノードとして保存され、編集後もデータが失われません。
- **すぐに利用可能** — ツールバー、フローティングツールバー、テーブル、アップロードライフサイクル付き画像、シンタックスハイライト付きコードブロック、アドモニション（警告等）、絵文字ピッカー、リンク管理、i18n をすべて内蔵。
- **テーマ対応** — shadcn/ui 互換の CSS 変数を使用。ライト/ダークモードを標準サポート。

## 目次

- [インストール](#インストール)
- [クイックスタート](#クイックスタート)
- [アーキテクチャ](#アーキテクチャ)
- [Props リファレンス](#props-リファレンス)
- [Ref API (`IAsdocEditorRef`)](#ref-api)
- [サポートされている AsciiDoc 構文](#サポートされている-asciidoc-構文)
- [テーマ設定](#テーマ設定)
- [多言語対応 (i18n)](#多言語対応-i18n)
- [画像の取り扱い](#画像の取り扱い)
- [Include ディレクティブ](#include-ディレクティブ)
- [静的 HTML 生成 (SSG)](#静的-html-生成-ssg)
- [公開モジュール](#公開モジュール)
- [サンプルアプリケーション](#サンプルアプリケーション)
- [開発](#開発)
- [ライセンス](#ライセンス)

## インストール

```bash
pnpm add asdoc-wysiwyg
# または
npm install asdoc-wysiwyg
```

**Peer dependencies:** `react >=19` および `react-dom >=19`。

### CSS の設定

以下のいずれかを選択してください：

```tsx
// オプション A: プリビルド済みバンドル (テーマ + Tailwind ユーティリティを含む、最も簡単)
import 'asdoc-wysiwyg/dist/bundle.css';

// オプション B: 独自の Tailwind v4 を使用する場合 — コンポーネントスタイルとテーマを個別にインポート
import 'asdoc-wysiwyg/style.css';
import 'asdoc-wysiwyg/theme.css';
```

## クイックスタート

```tsx
import { useRef, useState } from 'react';
import { AsdocEditor, type IAsdocEditorRef } from 'asdoc-wysiwyg';
import 'asdoc-wysiwyg/dist/bundle.css';

export function App() {
  const [content, setContent] = useState('== Hello AsciiDoc\n\nここに入力を開始してください。');
  const editorRef = useRef<IAsdocEditorRef>(null);

  const handleSave = async () => {
    if (!editorRef.current) return;

    // 現在の AsciiDoc ソースを取得
    const asciidoc = editorRef.current.getAsciiDoc();

    // blob: URL のままの画像をアップロードして置換
    const finalizedAsciiDoc = await editorRef.current.finalizeImages(async (file) => {
      const formData = new FormData();
      formData.append('file', file);
      const res = await fetch('/api/upload', { method: 'POST', body: formData });
      const { url } = await res.json();
      return url; // 例: "https://cdn.example.com/image.png"
    });

    await fetch('/api/documents', {
      method: 'POST',
      body: JSON.stringify({ content: finalizedAsciiDoc }),
    });
  };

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

## アーキテクチャ

```text
┌─────────────────────────────────────────────────────┐
│  React ホストアプリケーション                        │
│                                                     │
│  value (AsciiDoc 文字列)                             │
│    ↓                                                │
│  AsciiDocTipTapConverter.asciidocToTipTapJson()     │
│    ↓                                                │
│  ┌───────────────────────────────────────────────┐  │
│  │  TipTap / ProseMirror (JSON ドキュメントモデル) │  │
│  │                                               │  │
│  │  AsdocEditor ← AsdocToolbar                   │  │
│  │       ↕ FloatingToolbar / TableToolbar         │  │
│  │       ↕ ImageToolbar / EmojiPicker             │  │
│  └───────────────────────────────────────────────┘  │
│    ↓                                                │
│  JsonToAsciiDocConverter.convertToAsciiDoc()        │
│    ↓                                                │
│  onChange (AsciiDoc 文字列)                          │
└─────────────────────────────────────────────────────┘
```

編集モデルは内部的には TipTap の JSON です。AsciiDoc は純粋に **入出力** フォーマットとして機能します：

1. **インポート:** AsciiDoc → パース → TipTap JSON ノード
2. **編集:** ユーザーは ProseMirror のリッチテキストモデルを操作
3. **エクスポート:** TipTap JSON → シリアライズ → AsciiDoc 文字列

## Props リファレンス

### `IAsdocEditorProps`

| Prop | 型 | デフォルト | 説明 |
|------|------|---------|-------------|
| `value` | `string` | — | AsciiDoc ソース文字列 |
| `onChange` | `(asciidoc: string) => void` | — | コンテンツ変更時に更新後の AsciiDoc で呼び出し |
| `editable` | `boolean` | `true` | 編集の有効/無効 |
| `toolbarMode` | `'fixed' \| 'hidden' \| 'floating'` | `'fixed'` | ツールバーの表示戦略 |
| `enableImage` | `boolean` | `true` | 画像挿入の有効化 |
| `enableTable` | `boolean` | `true` | テーブルサポートの有効化 |
| `enableCodeBlock` | `boolean` | `true` | コードブロックの有効化 |
| `enableLink` | `boolean` | `true` | リンク挿入の有効化 |
| `showDownloadButton` | `boolean` | `false` | ツールバーに `.adoc` ダウンロードボタンを表示 |
| `downloadFilename` | `string` | `'document.adoc'` | ダウンロード時のファイル名 |
| `className` | `string` | `''` | 追加の CSS クラス |
| `style` | `React.CSSProperties` | — | インラインスタイル |
| `enableVerticalScroll` | `boolean` | `true` | 固定高での垂直スクロール有効化 |
| `autoHeight` | `boolean` | `false` | コンテンツに合わせて高さを自動調整 |
| `showSyntaxStatus` | `boolean` | `debug` | AsciiDoc シンタックスステータスバーを表示 |
| `showPasteDebug` | `boolean` | `false` | ペーストイベントのデバッグパネルを表示 |
| `debug` | `boolean` | `false` | デバッグモード (ステータスバー + ペーストデバッグ有効) |
| `publicImagePathPrefix` | `string` | — | 相対パス画像に付与するプレフィックス |
| `includeMap` | `Record<string, string>` | — | `include::` 解決用の静的マップ |
| `includeResolver` | `AsciiDocIncludeResolver` | — | `include::` 解決用の非同期関数 |
| `asciidocAttributes` | `Record<string, string \| number \| boolean \| null \| undefined>` | — | 条件分岐等で使用するドキュメント属性 |
| `preserveUnresolvedDirectives` | `boolean` | — | 解決できない `include::`/`ifdef::` をそのまま保持 |
| `maxIncludeDepth` | `number` | — | `include::` 展開の最大再帰深度 |
| `supportedLanguages` | `ILanguageOption[]` | — | コードブロックで選択可能な言語リスト |
| `extensions` | `unknown[]` | — | 追加の TipTap 拡張機能 |
| `onContentChange` | `(content: JSONContent) => void` | — | 変更時に TipTap JSON で呼び出し |
| `onSelectionChange` | `(info: ISelectionInfo \| null) => void` | — | 選択範囲変更時に呼び出し |
| `onEditorReady` | `(editor: Editor) => void` | — | エディタ初期化完了時に呼び出し |
| `onBlur` | `() => void` | — | フォーカス喪失時に呼び出し |
| `onFocus` | `() => void` | — | フォーカス時に呼び出し |
| `onImageSourceSelect` | `(file: File) => string \| Promise<string>` | — | 画像選択/ドロップ時のカスタムハンドラ |

## Ref API (`IAsdocEditorRef`)

`AsdocEditor` に `ref` を渡すことで、以下のメソッドにアクセスできます：

```tsx
const editorRef = useRef<IAsdocEditorRef>(null);

// 現在の AsciiDoc ソースを取得
editorRef.current.getAsciiDoc();

// アップロード待ちの画像を取得 (blob: URL → File オブジェクト)
editorRef.current.getPendingFiles();

// 保留中の画像をアップロードして AsciiDoc を更新
await editorRef.current.finalizeImages(async (file) => {
  // アップロードして恒久的な URL を返す
  return 'https://cdn.example.com/uploaded-image.png';
});
```

| メソッド | 戻り値 | 説明 |
|--------|---------|-------------|
| `getAsciiDoc()` | `string` | 現在のエディタコンテンツを AsciiDoc としてシリアライズして取得 |
| `getPendingFiles()` | `Map<string, File>` | 未アップロードの `blob:` URL と `File` オブジェクトのマップを取得 |
| `finalizeImages(uploadFn)` | `Promise<string>` | 保留中の画像をアップロードし、DOM とソース内の URL を置換。最終的な AsciiDoc を返す |

## サポートされている AsciiDoc 構文

### 編集可能 (WYSIWYG)

| 構文 | AsciiDoc 表現 |
|--------|------------------------|
| **見出し** | `== H1` 〜 `====== H5` |
| **太字** | `*text*` |
| **斜体** | `_text_` |
| **インラインコード** | `+text+` |
| **取り消し線** | `[line-through]#text#` |
| **リンク** | `link:https://example.com[ラベル]` |
| **箇条書き** | `* item` (ネスト: `** item`) |
| **番号付きリスト** | `. item` (ネスト: `.. item`) |
| **引用** | `____` デリミタブロック |
| **コードブロック** | `[source,lang]` + `----` デリミタブロック |
| **画像** | `image::path[alt]` |
| **テーブル** | `|===` デリミタ (ヘッダー行サポート) |
| **アドモニション** | `NOTE:`, `TIP:`, `IMPORTANT:`, `WARNING:`, `CAUTION:` |
| **水平線** | `'''` |
| **絵文字** | 内蔵ピッカーによる Unicode 絵文字 |

### 保持 (パススルー)

エディタがネイティブで対応していない構文は `rawAsciiDocBlock` ノードとして保存され、データ損失なく保持されます：

- `include::partial.adoc[]`
- `ifdef::` / `ifndef::` / `endif::` 条件分岐
- カスタムマクロや拡張構文

## テーマ設定

asdoc-wysiwyg は [shadcn/ui](https://ui.shadcn.com) 互換の CSS カスタムプロパティを使用しています。デザインシステムに合わせて上書き可能です：

```css
:root {
  --background: 0 0% 100%;
  --foreground: 222.2 84% 4.9%;
  --primary: 222.2 47.4% 11.2%;
  --primary-foreground: 210 40% 98%;
  --border: 214.3 31.8% 91.4%;
  --muted: 210 40% 96.1%;
  --muted-foreground: 215.4 16.3% 46.9%;
  --radius: 0.5rem;
  /* 詳細は theme.css を参照 */
}

/* ダークモード */
.dark {
  --background: 222.2 84% 4.9%;
  --foreground: 210 40% 98%;
  /* ... */
}
```

Tailwind CSS v4 を使用している場合は、CSS でテーマをインポートしてください：

```css
@import "tailwindcss";
@source "./node_modules/asdoc-wysiwyg/dist/*.js";
@import "asdoc-wysiwyg/theme.css";
```

## 多言語対応 (i18n)

すべての UI ラベルは `I18nProvider` を通じた翻訳キーで管理されています。ハードコードされたテキストはなく、すべて `t(key)` を介して解決されます。

```tsx
import { I18nProvider, AsdocEditor, I18N_KEYS, type Translator } from 'asdoc-wysiwyg';
import { useTranslation } from 'react-i18next';

function App() {
  const { t: reactI18nT } = useTranslation();
  const t: Translator = (key, fallback) => reactI18nT(key, { defaultValue: fallback ?? key });

  return (
    <I18nProvider t={t}>
      <AsdocEditor value={content} onChange={setContent} />
    </I18nProvider>
  );
}
```

`I18N_KEYS` 定数は、ツールバー、テーブル、絵文字、画像、リンク、アドモニションなどの各エリアで使用される翻訳キーをエクスポートしています。詳細は [docs/i18n.md](docs/i18n.md) を参照してください。

## 画像の取り扱い

3 つの画像ワークフローをサポートしています：

### 1. ドラッグ＆ドロップ / ペースト / ピッカー

エディタへのドラッグ＆ドロップ、クリップボードからのペースト、または画像ピッカーダイアログから画像を追加できます。デフォルトでは画像は `blob:` URL として保存されます。

### 2. カスタム `onImageSourceSelect`

画像ファイルを即座にアップロード（例: S3 へ）するコールバックを提供できます：

```tsx
<AsdocEditor
  onImageSourceSelect={async (file) => {
    const url = await uploadToS3(file);
    return url; // image::url[alt] に直接使用されます
  }}
/>
```

### 3. `finalizeImages` による事後アップロード

編集時は `blob:` URL として保持し、保存時に一括アップロードします：

```tsx
const asciidoc = await editorRef.current.finalizeImages(async (file) => {
  return await uploadToServer(file);
});
// asciidoc には blob: URL ではなく恒久的な URL が含まれます
```

## Include ディレクティブ

2 つの方法で `include::` ディレクティブの解決をサポートしています：

```tsx
// 静的マップ — 既知の include ファイル用
<AsdocEditor
  includeMap={{
    'partials/header.adoc': '== Common Header\n\nShared content here.',
  }}
/>

// 非同期リゾルバ — 動的/サーバーサイドの解決用
<AsdocEditor
  includeResolver={async (target, attrs, context) => {
    const response = await fetch(`/api/includes/${target}`);
    return await response.text();
  }}
  maxIncludeDepth={5}
/>
```

条件分岐ディレクティブ (`ifdef::`, `ifndef::`) は `asciidocAttributes` で評価されます：

```tsx
<AsdocEditor
  asciidocAttributes={{ 'backend-html5': true }}
  preserveUnresolvedDirectives
/>
```

## 静的 HTML 生成 (SSG)

サーバーサイドまたはビルド時の HTML 生成用：

```ts
import { StaticHtmlGenerator } from 'asdoc-wysiwyg';

const html = await StaticHtmlGenerator.generateStaticHtml(
  '== Hello\n\nParagraph text.',
  { safe: 'safe', doctype: 'article', headerFooter: false }
);
```

> **注意:** `StaticHtmlGenerator` は内部で `asciidoctor` (Asciidoctor.js) を使用します。ランタイムでこの API を使用する場合は、`asciidoctor` が利用可能である必要があります。

## 公開モジュール

### コンポーネント

| エクスポート | 説明 |
|--------|-------------|
| `AsdocEditor` | メインの WYSIWYG エディタコンポーネント |
| `AsdocToolbar` | スタンドアロンツールバー (内部で使用) |
| `AsdocSyntaxStatus` | 現在のノード情報を表示するステータスバー |
| `EmojiPicker` | 絵文字ピッカーコンポーネント |
| `ImagePicker` | 画像ピッカーダイアログ |
| `LinkContextMenu` | リンクの右クリックメニュー |
| `TableContextMenu` | テーブルの右クリックメニュー |
| `TableToolbar` | テーブル操作用のフローティングツールバー |
| `TableEdgeControls` | テーブル端の行/列追加ボタン |

### 拡張機能 (Extensions)

| エクスポート | 説明 |
|--------|-------------|
| `AdmonitionExtension` | NOTE/TIP/IMPORTANT/WARNING/CAUTION 用の TipTap ノード |
| `RawAsciiDocBlockExtension` | 未サポート構文を保持するための TipTap ノード |
| `CustomCodeBlock` | 言語選択とハイライト付きの拡張コードブロック |
| `TableForceExtension` | TipTap テーブル動作の修正 |
| `TableHoverExtension` | テーブルのホバー UI エフェクト |
| `TableResizeEnhancement` | 列のリサイズ機能の改善 |

### フック (Hooks)

| エクスポート | 説明 |
|--------|-------------|
| `useTableToolbar` | テーブルツールバーの位置と表示管理 |

### ユーティリティ

| エクスポート | 説明 |
|--------|-------------|
| `I18nProvider` / `useI18n` / `defaultT` | i18n コンテキストとユーティリティ |
| `I18N_KEYS` | すべての翻訳キー定数 |
| `createLogger` / `createContextLogger` | 構造化ロギングユーティリティ |
| `SelectionUtils` | 選択範囲の解析ヘルパー |
| `EMOJI_DATA` / `EMOJI_CATEGORIES` | カスタムピッカー実装用の絵文字データ |

### 型定義 (Types)

| エクスポート | 説明 |
|--------|-------------|
| `IAsdocEditorProps` | エディタコンポーネントの Props |
| `IAsdocEditorRef` | Ref API の型定義 |
| `ToolbarMode` | `'fixed' \| 'hidden' \| 'floating'` |
| `ISelectionInfo` | 選択範囲の詳細状態 |
| `I18nKey` | 全翻訳キーの Union 型 |
| `ILanguageOption` | コードブロックの言語オプション |
| `IEmoji` / `EmojiCategory` | 絵文字データ関連の型 |
| `Translator` | i18n 翻訳関数の型 |
| `AsciiDocIncludeResolver` | 非同期 include リゾルバの型 |
| `AsciiDocToTipTapOptions` | AsciiDoc→TipTap 変換時のオプション |

## サンプルアプリケーション

`example/` ディレクトリに、Vite + React で構築されたデモアプリが含まれています：

```bash
cd example
pnpm install
pnpm dev
```

デモアプリでは以下を確認できます：

- すべてのエディタ機能 (ツールバー、フローティング、テーブル、画像、コード、アドモニション)
- 機能のトグル (画像、テーブル、コード、リンクの有効化/無効化)
- テーマ切り替え (ライト/ダーク)
- ツールバーモード切り替え (fixed/hidden/floating)
- 画像の確定ワークフロー
- AsciiDoc ソースプレビュー
- Asciidoctor CLI による **HTML, PDF, EPUB へのエクスポート**

### エクスポート機能

デモアプリには、サーバーサイドエクスポートを提供する Vite プラグイン (`asciidocExportPlugin.ts`) が含まれています：

| フォーマット | 必要な CLI ツール | 出力 |
|--------|-------------------|--------|
| HTML | `asciidoctor` | `.html` ファイル |
| PDF | `asciidoctor-pdf` | 日本語フォント対応 `.pdf` |
| EPUB | `asciidoctor-epub3` | `.epub` 電子書籍 |

エクスポートの可否は実行時に自動検出されます。CLI ツールがインストールされていない場合、対応するボタンは無効化されます。

## 開発

### 前提条件

- **Node.js** >= 18
- **pnpm** (パッケージマネージャー)
- **Bun** (CSS バンドルおよび開発ビルド用のランタイム)

### スクリプト

```bash
pnpm install          # 依存関係のインストール
pnpm run verify       # 全チェック実行 (typecheck → lint → format:check → test)
pnpm run build        # ライブラリビルド (JS + CSS + types)
pnpm run test         # テストの実行
pnpm run test:watch   # ウォッチモードでのテスト実行
pnpm run lint:fix     # 構文チェックと修正 (Biome)
pnpm run format       # コード整形 (Biome)
```

### `verify` の実行内容 (順序通り):

1. `typecheck` — TypeScript の厳密な型チェック
2. `lint` — Biome によるリンティング
3. `format:check` — Biome による整形チェック
4. `test` — Vitest によるテストスイート実行

### プロジェクト構造

```
src/
├── components/         # React コンポーネント (エディタ、ツールバー、ピッカー)
│   ├── AsdocEditor.tsx        # メインエディタ
│   ├── AsdocToolbar.tsx       # 固定/フローティングツールバー
│   ├── AsdocSyntaxStatus.tsx  # ステータスバー
│   ├── toolbar/               # ツールバーサブコンポーネント
│   └── ui/                    # 共有 UI コンポーネント
├── converters/         # AsciiDoc ↔ TipTap JSON コンバーター
│   ├── AsciiDocTipTapConverter.ts   # AsciiDoc → TipTap JSON
│   ├── JsonToAsciiDocConverter.ts   # TipTap JSON → AsciiDoc
│   └── StaticHtmlGenerator.ts      # AsciiDoc → HTML (SSG)
├── extensions/         # TipTap 拡張機能
│   ├── AdmonitionExtension.ts       # アドモニションブロック
│   ├── RawAsciiDocBlockExtension.ts # 未サポート構文保持
│   ├── AsciiDocPasteExtension.ts    # AsciiDoc ペースト検出
│   └── AsciiDocShortcutsExtension.ts # 入力ショートカット
├── hooks/              # React フック
├── i18n/               # 多言語対応
├── types/              # TypeScript 型定義
├── utils/              # ユーティリティ関数
└── constants/          # 定数 (絵文字データ等)
```

### 技術スタック

| レイヤー | ツール |
|-------|------|
| エディタエンジン | [TipTap](https://tiptap.dev) v3 / ProseMirror |
| フレームワーク | React 19 |
| 言語 | TypeScript (strict) |
| ビルド | Vite (library mode) |
| スタイリング | Tailwind CSS v4 + CSS カスタムプロパティ |
| テスト | Vitest + Testing Library + jsdom |
| リンター/フォーマッタ | [Biome](https://biomejs.dev) |
| パッケージ管理 | pnpm |
| AsciiDoc 参照 | [Asciidoctor.js](https://docs.asciidoctor.org/asciidoctor.js) (oracle test 用) |

## ライセンス

[MIT](LICENSE) © Yuji Noguchi

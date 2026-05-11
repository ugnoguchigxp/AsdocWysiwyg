import type { JSONContent } from '@tiptap/react';
import { describe, expect, it } from 'vitest';
import { JsonToMarkdownConverter } from './JsonToMarkdownConverter';

describe('Reference-style link export', () => {
  it('should export links in reference style with definitions at the end', () => {
    const json: JSONContent = {
      type: 'doc',
      content: [
        {
          type: 'paragraph',
          content: [
            {
              type: 'text',
              text: '管理画面、SSG、認証、メディア管理、プラグイン拡張までを統合し、',
            },
            {
              type: 'text',
              text: 'クラウド環境やエッジ向けのコンテンツプラットフォーム',
              marks: [{ type: 'bold' }],
            },
            { type: 'text', text: 'として活用できます。(' },
            {
              type: 'text',
              text: 'GitHub',
              marks: [
                {
                  type: 'link',
                  attrs: {
                    href: 'https://github.com/ugnoguchigxp/feather-cms?utm_source=chatgpt.com',
                    title: 'GitHub - ugnoguchigxp/feather-cms',
                  },
                },
              ],
            },
            { type: 'text', text: ')' },
          ],
        },
        {
          type: 'paragraph',
          content: [{ type: 'text', text: 'ほかの文' }],
        },
      ],
    };

    const markdown = JsonToMarkdownConverter.convertToMarkdown(json, { referenceStyleLinks: true });

    console.log('=== Exported Markdown ===');
    console.log(markdown);

    // 参照形式リンクの確認
    expect(markdown).toContain('[GitHub][1]');

    // 文末のリンク定義の確認
    expect(markdown).toContain(
      '[1]: https://github.com/ugnoguchigxp/feather-cms?utm_source=chatgpt.com "GitHub - ugnoguchigxp/feather-cms"',
    );

    // 期待される形式
    const expectedPattern =
      /\[GitHub\]\[1\][\s\S]*\[1\]: https:\/\/github\.com\/ugnoguchigxp\/feather-cms/;
    expect(markdown).toMatch(expectedPattern);
  });
});

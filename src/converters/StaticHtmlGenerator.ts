import Asciidoctor from 'asciidoctor';

export interface SsgOptions {
  safe?: 'unsafe' | 'safe' | 'server' | 'secure';
  doctype?: 'article' | 'book' | 'manpage' | 'inline';
  headerFooter?: boolean;
}

/**
 * Static HTML Generator
 * Generates static HTML from AsciiDoc using Asciidoctor.
 * Suitable for SSG (Static Site Generation).
 */
export class StaticHtmlGenerator {
  private constructor() {
    // Intentionally empty
  }

  /**
   * Generates static HTML from AsciiDoc string
   */
  static async generateStaticHtml(asciidoc: string, options?: SsgOptions): Promise<string> {
    const processor = Asciidoctor();
    const html = processor.convert(asciidoc, {
      safe: options?.safe ?? 'safe',
      doctype: options?.doctype ?? 'article',
      header_footer: options?.headerFooter ?? false,
    });

    return String(html);
  }
}

import Asciidoctor from 'asciidoctor';

const processor = Asciidoctor();

export const renderAsciiDocToHtml = (asciidoc: string): string => {
  const html = processor.convert(asciidoc, {
    safe: 'safe',
    doctype: 'article',
    header_footer: false,
  });

  return String(html);
};

import { execFile } from 'node:child_process';
import { access, mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { promisify } from 'node:util';

import type { Plugin, PreviewServer, ViteDevServer } from 'vite';

const execFileAsync = promisify(execFile);

type ExportFormat = 'html' | 'pdf' | 'epub';

type FormatConfig = {
  command: string;
  extension: string;
  contentType: string;
  filename: string;
};

const FORMAT_CONFIG: Record<ExportFormat, FormatConfig> = {
  html: {
    command: 'asciidoctor',
    extension: 'html',
    contentType: 'text/html; charset=utf-8',
    filename: 'document.html',
  },
  pdf: {
    command: 'asciidoctor-pdf',
    extension: 'pdf',
    contentType: 'application/pdf',
    filename: 'document.pdf',
  },
  epub: {
    command: 'asciidoctor-epub3',
    extension: 'epub',
    contentType: 'application/epub+zip',
    filename: 'document.epub',
  },
};

const CANDIDATE_JP_FONT_PAIRS = [
  {
    normal: '/System/Library/Fonts/ヒラギノ角ゴシック W4.ttc',
    bold: '/System/Library/Fonts/ヒラギノ角ゴシック W7.ttc',
  },
  {
    normal: '/System/Library/Fonts/Hiragino Sans GB.ttc',
    bold: '/System/Library/Fonts/Hiragino Sans GB.ttc',
  },
] as const;

const readRequestBody = (req: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    const chunks: Buffer[] = [];
    req.on('data', (chunk) => {
      chunks.push(Buffer.from(chunk));
    });
    req.on('end', () => {
      resolve(Buffer.concat(chunks).toString('utf8'));
    });
    req.on('error', reject);
  });

const isCommandAvailable = async (command: string): Promise<boolean> => {
  try {
    await execFileAsync(command, ['--version']);
    return true;
  } catch (error) {
    const maybeError = error as NodeJS.ErrnoException;
    if (maybeError.code === 'ENOENT') {
      return false;
    }
    return true;
  }
};

const resolveExistingPath = async (path: string): Promise<boolean> => {
  try {
    await access(path);
    return true;
  } catch {
    return false;
  }
};

const writePdfThemeIfPossible = async (workDir: string): Promise<string | null> => {
  for (const pair of CANDIDATE_JP_FONT_PAIRS) {
    const [normalExists, boldExists] = await Promise.all([
      resolveExistingPath(pair.normal),
      resolveExistingPath(pair.bold),
    ]);
    if (!normalExists || !boldExists) continue;

    const themePath = join(workDir, 'pdf-theme-ja.yml');
    const yaml = `extends: default
font:
  catalog:
    merge: true
    JP:
      normal: ${pair.normal}
      bold: ${pair.bold}
      italic: ${pair.normal}
      bold_italic: ${pair.bold}
  fallbacks: [JP]
`;
    await writeFile(themePath, yaml, 'utf8');
    return themePath;
  }
  return null;
};

const convertAsciiDoc = async (content: string, format: ExportFormat): Promise<Buffer> => {
  const formatConfig = FORMAT_CONFIG[format];
  const workDir = await mkdtemp(join(tmpdir(), 'asdoc-export-'));
  const inputPath = join(workDir, 'input.adoc');
  const outputPath = join(workDir, `output.${formatConfig.extension}`);

  try {
    await writeFile(inputPath, content, 'utf8');

    const args = ['-a', 'allow-uri-read', '-o', outputPath, inputPath];
    if (format === 'pdf') {
      const themePath = await writePdfThemeIfPossible(workDir);
      if (themePath) {
        args.unshift('-a', `pdf-theme=${themePath}`);
      } else {
        args.unshift('-a', 'pdf-theme=default-with-fallback-font');
      }
    }

    await execFileAsync(formatConfig.command, args, {
      cwd: workDir,
      env: process.env,
    });

    return await readFile(outputPath);
  } finally {
    await rm(workDir, { recursive: true, force: true });
  }
};

const sendJson = (res: ServerResponse, status: number, body: unknown) => {
  const payload = JSON.stringify(body);
  res.statusCode = status;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Content-Length', Buffer.byteLength(payload));
  res.end(payload);
};

const mountHandlers = (server: ViteDevServer | PreviewServer) => {
  server.middlewares.use('/api/asciidoc/capabilities', async (_req, res) => {
    try {
      const [html, pdf, epub] = await Promise.all([
        isCommandAvailable(FORMAT_CONFIG.html.command),
        isCommandAvailable(FORMAT_CONFIG.pdf.command),
        isCommandAvailable(FORMAT_CONFIG.epub.command),
      ]);
      sendJson(res, 200, { html, pdf, epub });
    } catch (error) {
      sendJson(res, 500, {
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });

  server.middlewares.use('/api/asciidoc/export', async (req, res) => {
    if (req.method !== 'POST') {
      sendJson(res, 405, { message: 'Method Not Allowed' });
      return;
    }

    try {
      const raw = await readRequestBody(req);
      const parsed = JSON.parse(raw) as {
        format?: string;
        content?: string;
      };

      const format = parsed.format;
      const content = parsed.content?.trim();

      if (format !== 'html' && format !== 'pdf' && format !== 'epub') {
        sendJson(res, 400, { message: 'Unsupported export format' });
        return;
      }
      if (!content) {
        sendJson(res, 400, { message: 'AsciiDoc content is required' });
        return;
      }

      const formatConfig = FORMAT_CONFIG[format];
      const commandAvailable = await isCommandAvailable(formatConfig.command);
      if (!commandAvailable) {
        sendJson(res, 501, {
          message: `${formatConfig.command} is not available in the current environment`,
        });
        return;
      }

      const output = await convertAsciiDoc(content, format);
      res.statusCode = 200;
      res.setHeader('Content-Type', formatConfig.contentType);
      res.setHeader('Content-Disposition', `attachment; filename="${formatConfig.filename}"`);
      res.setHeader('Content-Length', output.length);
      res.end(output);
    } catch (error) {
      sendJson(res, 500, {
        message: error instanceof Error ? error.message : String(error),
      });
    }
  });
};

export const asciidocExportPlugin = (): Plugin => ({
  name: 'example-asciidoc-export-plugin',
  configureServer(server) {
    mountHandlers(server);
  },
  configurePreviewServer(server) {
    mountHandlers(server);
  },
});

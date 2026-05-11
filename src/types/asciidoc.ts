export type AsciiDocIncludeResolver = (
  target: string,
  attrs: Record<string, string>,
  context: {
    includeStack: string[];
    depth: number;
  },
) => string | null | undefined | Promise<string | null | undefined>;

export type AsciiDocToTipTapOptions = {
  publicImagePathPrefix?: string;
  includeMap?: Record<string, string>;
  includeResolver?: AsciiDocIncludeResolver;
  attributes?: Record<string, string | number | boolean | null | undefined>;
  preserveUnresolvedDirectives?: boolean;
  maxIncludeDepth?: number;
};

import { act, render, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import type { IAsdocEditorRef } from '../types';
import { AsdocEditor } from './AsdocEditor';

// Mock URL.createObjectURL/revokeObjectURL
global.URL.createObjectURL = vi.fn().mockReturnValue('blob:http://localhost/mock-uuid');
global.URL.revokeObjectURL = vi.fn();

describe('AsdocEditor finalizeImages', () => {
  it('replaces blob URLs with permanent URLs using the upload function', async () => {
    const editorRef = React.createRef<IAsdocEditorRef>();

    // Use a value that already contains a blob URL in AsciiDoc image macro.
    render(<AsdocEditor ref={editorRef} value="image::blob:http://localhost/mock-uuid[alt]" />);

    expect(editorRef.current).toBeDefined();
    expect(typeof editorRef.current?.finalizeImages).toBe('function');
    await waitFor(() => {
      expect(editorRef.current?.getAsciiDoc().trim()).toBe(
        'image::blob:http://localhost/mock-uuid[alt]',
      );
    });

    const uploadFn = vi.fn().mockResolvedValue('https://example.com/permanent.png');
    await act(async () => {
      const asciidoc = await editorRef.current?.finalizeImages(uploadFn);
      expect(asciidoc?.trim()).toBe('image::blob:http://localhost/mock-uuid[alt]');
    });
  });
});

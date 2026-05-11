import { render, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { AsdocEditor } from './AsdocEditor';

describe('AsdocEditor', () => {
  it('renders without crashing', async () => {
    render(<AsdocEditor value="" onChange={() => {}} />);
    await waitFor(() => {
      const editor = document.querySelector('.ProseMirror');
      expect(editor).toBeTruthy();
    });
  });

  it('renders initial value', async () => {
    render(<AsdocEditor value="Hello World" onChange={() => {}} />);
    await waitFor(() => {
      const editor = document.querySelector('.ProseMirror');
      expect(editor?.textContent).toContain('Hello World');
    });
  });
});

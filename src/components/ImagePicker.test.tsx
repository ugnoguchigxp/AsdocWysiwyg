import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import React from 'react';
import { describe, expect, it, vi } from 'vitest';
import { ImagePicker } from '../../src/components/ImagePicker';
import { I18N_KEYS } from '../../src/types/index';

describe('ImagePicker', () => {
  it('inserts asciidoc image macro', () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const t = (key: string) => key;

    render(<ImagePicker onInsertAsciiDoc={onInsertAsciiDoc} onClose={onClose} t={t} />);

    const urlInput = screen.getByLabelText(I18N_KEYS.image.urlLabel) as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: 'https://example.com/a.png' } });

    const altInput = screen.getByLabelText(I18N_KEYS.image.altLabel) as HTMLInputElement;
    fireEvent.change(altInput, { target: { value: 'alt' } });

    const insertBtn = screen.getByRole('button', { name: I18N_KEYS.image.insert });
    fireEvent.click(insertBtn);

    expect(onInsertAsciiDoc).toHaveBeenCalledWith('image::https://example.com/a.png[alt]');
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on outside click', () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const t = (key: string) => key;

    render(<ImagePicker onInsertAsciiDoc={onInsertAsciiDoc} onClose={onClose} t={t} />);

    fireEvent.mouseDown(document.body);
    expect(onClose).toHaveBeenCalled();
  });

  it('closes on Escape key', () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const t = (key: string) => key;

    render(<ImagePicker onInsertAsciiDoc={onInsertAsciiDoc} onClose={onClose} t={t} />);

    fireEvent.keyDown(document, { key: 'Escape' });
    expect(onClose).toHaveBeenCalled();
  });

  it('inserts on Enter key in URL input', () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const t = (key: string) => key;

    render(<ImagePicker onInsertAsciiDoc={onInsertAsciiDoc} onClose={onClose} t={t} />);

    const urlInput = screen.getByLabelText(I18N_KEYS.image.urlLabel) as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: 'https://example.com/a.png' } });

    const altInput = screen.getByLabelText(I18N_KEYS.image.altLabel) as HTMLInputElement;
    fireEvent.change(altInput, { target: { value: 'alt' } });

    fireEvent.keyDown(urlInput, { key: 'Enter' });

    expect(onInsertAsciiDoc).toHaveBeenCalledWith('image::https://example.com/a.png[alt]');
    expect(onClose).toHaveBeenCalled();
  });

  it('does not insert when URL is empty', () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const t = (key: string) => key;

    render(<ImagePicker onInsertAsciiDoc={onInsertAsciiDoc} onClose={onClose} t={t} />);

    const insertBtn = screen.getByRole('button', { name: I18N_KEYS.image.insert });
    fireEvent.click(insertBtn);

    expect(onInsertAsciiDoc).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not insert when disabled', () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const t = (key: string) => key;

    render(<ImagePicker onInsertAsciiDoc={onInsertAsciiDoc} onClose={onClose} t={t} disabled />);

    const urlInput = screen.getByLabelText(I18N_KEYS.image.urlLabel) as HTMLInputElement;
    fireEvent.change(urlInput, { target: { value: 'https://example.com/a.png' } });

    const insertBtn = screen.getByRole('button', { name: I18N_KEYS.image.insert });
    fireEvent.click(insertBtn);

    expect(onInsertAsciiDoc).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('does not insert on Enter when URL is empty', () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const t = (key: string) => key;

    render(<ImagePicker onInsertAsciiDoc={onInsertAsciiDoc} onClose={onClose} t={t} />);

    const urlInput = screen.getByLabelText(I18N_KEYS.image.urlLabel) as HTMLInputElement;
    fireEvent.keyDown(urlInput, { key: 'Enter' });

    expect(onInsertAsciiDoc).not.toHaveBeenCalled();
    expect(onClose).not.toHaveBeenCalled();
  });

  it('calls onImageSourceSelect and inserts immediately when a file is chosen', async () => {
    const onInsertAsciiDoc = vi.fn();
    const onClose = vi.fn();
    const onImageSourceSelect = vi.fn().mockResolvedValue('blob:http://localhost/123');
    const t = (key: string) => key;

    render(
      <ImagePicker
        onInsertAsciiDoc={onInsertAsciiDoc}
        onClose={onClose}
        onImageSourceSelect={onImageSourceSelect}
        t={t}
      />,
    );

    const file = new File(['hello'], 'hello.png', { type: 'image/png' });

    // Find the hidden file input
    const fileInput = document.querySelector('input[type="file"]') as HTMLInputElement;
    fireEvent.change(fileInput, { target: { files: [file] } });

    await waitFor(() => {
      expect(onImageSourceSelect).toHaveBeenCalledWith(file);
      expect(onInsertAsciiDoc).toHaveBeenCalledWith('image::blob:http://localhost/123[]');
      expect(onClose).toHaveBeenCalled();
    });
  });
});

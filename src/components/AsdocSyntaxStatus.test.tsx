import { render, screen } from '@testing-library/react';
import React from 'react';
import { describe, expect, it } from 'vitest';
import { AsdocSyntaxStatus } from '../../src/components/AsdocSyntaxStatus';
import { I18N_KEYS } from '../../src/types/index';

describe('AsdocSyntaxStatus', () => {
  it('renders hint when no selectionInfo', () => {
    render(<AsdocSyntaxStatus selectionInfo={null} />);
    expect(screen.getByText(I18N_KEYS.syntaxStatus.help)).toBeTruthy();
  });

  it('renders selected text, asciidoc syntax, marks, and node type', () => {
    render(
      <AsdocSyntaxStatus
        selectionInfo={{
          selectedText: 'Hello',
          asciidocSyntax: '*Hello*',
          nodeType: 'paragraph',
          marks: ['Bold', 'Italic'],
        }}
      />,
    );

    expect(screen.getByText(new RegExp(`${I18N_KEYS.syntaxStatus.selectedText}`))).toBeTruthy();
    expect(screen.getByText('Hello')).toBeTruthy();
    expect(screen.getByText(new RegExp(`${I18N_KEYS.syntaxStatus.asciidocSyntax}`))).toBeTruthy();
    expect(screen.getByText('*Hello*')).toBeTruthy();
    expect(screen.getByText('Bold')).toBeTruthy();
    expect(screen.getByText('Italic')).toBeTruthy();
    expect(screen.getByText('paragraph')).toBeTruthy();
  });

  it('renders hint when selectedText is empty/whitespace', () => {
    render(
      <AsdocSyntaxStatus
        selectionInfo={{
          selectedText: '   ',
          asciidocSyntax: '',
          nodeType: 'paragraph',
          marks: [],
        }}
      />,
    );

    expect(screen.getByText(I18N_KEYS.syntaxStatus.help)).toBeTruthy();
  });
});

import type { NodeViewProps } from '@tiptap/core';
import { createLogger } from '../utils/logger';
import { RegularCodeBlockView } from './CodeBlockNodeView/RegularCodeBlockView';

const log = createLogger('CodeBlockNodeView');

export const CodeBlockNodeView = ({
  node,
  selected,
  editor,
  updateAttributes,
  deleteNode,
}: NodeViewProps) => {
  const language = node.attrs.language || '';

  log.debug('CodeBlockNodeView render', { language, editable: editor.isEditable, selected });

  return (
    <RegularCodeBlockView
      language={language}
      selected={selected}
      editable={editor.isEditable}
      updateAttributes={updateAttributes}
      deleteNode={deleteNode}
    />
  );
};

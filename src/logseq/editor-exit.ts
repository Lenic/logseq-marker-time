// Notices the user leaving a block's editor: Logseq edits a block in <textarea id="edit-block-<uuid>">
// in its main window. The plugin runs in an iframe of that window.

const EDITOR_ID = /^edit-block-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12})$/;

function hostDocument(): Document {
  const host = window.top;
  if (!host) throw new Error('the Logseq window is not reachable');
  return host.document;
}

// Calls onExit with the block's uuid and the text the editor held. Returns the function that stops
// watching.
export function watchEditorExit(onExit: (uuid: string, text: string) => void): () => void {
  const doc = hostDocument();
  const handler = (e: Event): void => {
    const target = e.target as Partial<HTMLTextAreaElement> | null;
    if (target?.tagName !== 'TEXTAREA' || typeof target.id !== 'string') return;
    const uuid = EDITOR_ID.exec(target.id)?.[1];
    if (uuid) onExit(uuid, target.value ?? '');
  };
  doc.addEventListener('focusout', handler, true);
  return () => {
    doc.removeEventListener('focusout', handler, true);
  };
}

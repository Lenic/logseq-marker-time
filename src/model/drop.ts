// The #drop strikethrough (see MEMORY.md, section 5.3): which rendered blocks to mark, and the
// style that strikes through a marked block and everything drawn inside it. Pure: no DOM, no API.
import { roleIdent } from './markers';

export const DROP_ATTR = 'data-mt-drop';
export const BLOCK_SELECTOR = '.ls-block[blockid]';

// Property areas keep their normal look
const NOT_PROPERTIES = ':not(.ls-properties-area *, .block-properties *)';

// Descendant selectors: a block drawn inside a marked block (child, embed) is struck through too,
// while the same block drawn elsewhere (reference, zoomed in) is not. The editor replaces the
// rendered content, so a block being edited is shown as it is.
export const DROP_STYLE = `
.ls-block[${DROP_ATTR}] :is(.block-content-inner, .block-body)${NOT_PROPERTIES} {
  text-decoration: line-through;
}
.ls-block[${DROP_ATTR}] .block-content :is(img, video, iframe, canvas, object, embed)${NOT_PROPERTIES} {
  filter: grayscale(1);
}
`;

// Uuids of the blocks tagged with the plugin's own #drop (never a user tag of the same name)
export function droppedBlocksQuery(): string {
  return `[:find ?u :where [?t :db/ident ${roleIdent('drop', 'tag')}] [?b :block/tags ?t] [?b :block/uuid ?u]]`;
}

export interface RenderedBlock {
  uuid: string;
  marked: boolean;
}

// Which rendered blocks need their mark added or removed
export function markChanges(
  rendered: readonly RenderedBlock[],
  dropped: ReadonlySet<string>,
): { mark: number[]; unmark: number[] } {
  const mark: number[] = [];
  const unmark: number[] = [];
  rendered.forEach((b, i) => {
    const want = dropped.has(b.uuid);
    if (want && !b.marked) mark.push(i);
    if (!want && b.marked) unmark.push(i);
  });
  return { mark, unmark };
}

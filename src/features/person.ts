// The Person tag: the one tag whose name is "Person" (see MEMORY.md, section 7). Whichever namespace
// it lives in (manka's is the user tag :user.class/Person); none, or more than one, means there is
// no Person tag to go by.
import type { Graph } from '../logseq/graph';
import type { Entity } from '../model/entity';
import type { Person } from '../model/mention-complete';

import { lastMentionedQuery, peopleQuery, toPeople } from '../model/mention-complete';

export const PERSON_TAG = 'Person';

export async function findPersonTag(graph: Graph): Promise<Entity | null> {
  const tags = (await graph.findByName(PERSON_TAG.toLowerCase())).filter((e) => e.kind === 'tag' && !e.deleted);
  return tags.length === 1 ? (tags[0] ?? null) : null;
}

export async function readPeople(graph: Graph): Promise<Person[]> {
  const tag = await findPersonTag(graph);
  if (!tag) return [];
  const [names, times] = await Promise.all([
    graph.queryRows(peopleQuery(tag.id)),
    graph.queryRows(lastMentionedQuery(tag.id)),
  ]);
  return toPeople(names, times);
}

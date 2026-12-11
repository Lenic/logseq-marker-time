// The six markers and the names of the tags and properties that belong to them.
// Everything lives in the plugin's namespace, which is derived from the plugin id: the id must
// therefore never change (see MEMORY.md, section 4).
import pkg from '../../package.json';

export const PLUGIN_ID: string = pkg.logseq.id;

export const MARKERS = ['done', 'date', 'confirm', 'update', 'revert', 'drop'] as const;
export type Marker = (typeof MARKERS)[number];

// The three entities a marker needs: its tag, its "<marker>-time" property, and the shared
// switch property (role "enabled") that stores the marker's switch on the tag
export type Role = 'tag' | 'time' | 'enabled';
export type PropertyRole = Exclude<Role, 'tag'>;

// Not just "enabled": a user property of that name would block every marker (it is a conflict)
export const ENABLED_PROPERTY = 'marker-enabled';

export function isMarker(s: string): s is Marker {
  return (MARKERS as readonly string[]).includes(s);
}

// Title of the entity playing `role` for `marker`, e.g. "done", "done-time", "marker-enabled"
export function roleName(marker: Marker, role: Role): string {
  switch (role) {
    case 'tag':
      return marker;
    case 'time':
      return `${marker}-time`;
    case 'enabled':
      return ENABLED_PROPERTY;
  }
}

// Internal name (db ident) of the entity playing `role`, e.g. ":plugin.class.<id>/done"
export function roleIdent(marker: Marker, role: Role): string {
  const kind = role === 'tag' ? 'class' : 'property';
  return `:plugin.${kind}.${PLUGIN_ID}/${roleName(marker, role)}`;
}

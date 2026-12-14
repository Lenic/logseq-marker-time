// The six markers, the read-only lock, and the names of the tags and properties that belong to
// them.
// Everything lives in the plugin's namespace, which is derived from the plugin id: the id must
// therefore never change (see MEMORY.md, section 4).
import pkg from '../../package.json';

export const PLUGIN_ID: string = pkg.logseq.id;

export const MARKERS = ['done', 'date', 'confirm', 'update', 'revert', 'drop'] as const;
export type Marker = (typeof MARKERS)[number];

// The read-only lock is switched on and off like a marker, but has no tag: just its property
export const LOCK = 'readonly';
export type Feature = Marker | typeof LOCK;

// The entities a feature needs. A marker: its tag, its "<marker>-time" property, and the shared
// switch property (role "enabled") that stores the marker's switch on the tag. The lock: its
// "readonly" property (role "lock"), which also holds the lock's switch, and the switch property.
export type Role = 'tag' | 'time' | 'lock' | 'enabled';
export type PropertyRole = Exclude<Role, 'tag'>;

// Not just "enabled": a user property of that name would block every marker (it is a conflict)
export const ENABLED_PROPERTY = 'marker-enabled';

export function isMarker(s: string): s is Marker {
  return (MARKERS as readonly string[]).includes(s);
}

// The roles a feature needs, in the order they are checked
export function featureRoles(feature: Feature): readonly Role[] {
  return feature === LOCK ? ['lock', 'enabled'] : ['tag', 'time', 'enabled'];
}

// The role whose entity stores the feature's switch
export function switchRole(feature: Feature): 'tag' | 'lock' {
  return feature === LOCK ? 'lock' : 'tag';
}

// Title of the entity playing `role` for `feature`, e.g. "done", "done-time", "readonly",
// "marker-enabled"
export function roleName(feature: Feature, role: Role): string {
  switch (role) {
    case 'tag':
      return feature;
    case 'time':
      return `${feature}-time`;
    case 'lock':
      return LOCK;
    case 'enabled':
      return ENABLED_PROPERTY;
  }
}

// Internal name (db ident) of the entity playing `role`, e.g. ":plugin.class.<id>/done"
export function roleIdent(feature: Feature, role: Role): string {
  const kind = role === 'tag' ? 'class' : 'property';
  return `:plugin.${kind}.${PLUGIN_ID}/${roleName(feature, role)}`;
}

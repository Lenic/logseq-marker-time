// Steps and blockers from a plan, written as sentences in the current language.
import type { Messages } from '../i18n';
import type { Role } from '../model/markers';
import type { Blocker, Step } from '../model/plan';

// How a role's name is written: tags with "#"
function shown(role: Role, name: string): string {
  return role === 'tag' ? `#${name}` : name;
}

export function describeStep(m: Messages, step: Step): string[] {
  switch (step.kind) {
    case 'createProperty':
      return [m.change.createProperty(step.name)];
    case 'createTag':
      return [m.change.createTag(step.name)];
    case 'rename':
      return [m.change.rename(shown(step.role, step.from), shown(step.role, step.to))];
    case 'fixSchema':
      return step.fields.map((f) => {
        switch (f) {
          case 'type':
            return m.change.type(step.name, m.typeNames[step.schema.type] ?? step.schema.type);
          case 'cardinality':
            return m.change.cardinality(step.name);
          case 'hidden':
            return m.change.hidden(step.name);
        }
      });
    case 'fixTagProperties':
      return [m.change.tagProperties(step.tagName, step.propertyName)];
  }
}

export function describeSteps(m: Messages, steps: readonly Step[]): string[] {
  return steps.flatMap((s) => describeStep(m, s));
}

export function describeBlocker(m: Messages, b: Blocker): string {
  switch (b.kind) {
    case 'ownDeleted':
      return m.blocker.ownDeleted(shown(b.role, b.name));
    case 'ownWrongKind':
      return m.blocker.ownWrongKind(shown(b.role, b.name));
    case 'conflict': {
      const { title, kind, deleted } = b.entity;
      if (deleted) return m.blocker.inTrash(title);
      return m.blocker[kind](title);
    }
  }
}

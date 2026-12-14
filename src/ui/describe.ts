// Steps and blockers from a plan, written as sentences in the current language.
import type { ConversionReport, Failure } from '../features/convert';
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

// Why switching on failed, one sentence per problem
export function describeFailure(m: Messages, f: Failure): string[] {
  switch (f.reason) {
    case 'blocked':
      return f.blockers.map((b) => describeBlocker(m, b));
    case 'unfixable':
      return [m.unfixable(describeSteps(m, f.steps))];
    case 'missing':
      return [m.missing(f.steps.map((s) => (s.kind === 'createTag' ? `#${s.name}` : 'name' in s ? s.name : '')))];
    case 'failed':
      return [m.failed(f.error)];
  }
}

export interface Toast {
  text: string;
  status: 'success' | 'warning';
}

// The toasts for one converted block: what was done first, then what was not
export function describeConversion(m: Messages, r: ConversionReport): Toast[] {
  const toasts: Toast[] = [];
  if (r.linked.length) {
    const created = new Map(r.newPeople.map((p) => [p.name, p.tagged]));
    const items = r.linked.map((name) => {
      const tagged = created.get(name);
      if (tagged === undefined) return `@${name}`;
      return tagged ? m.newPerson(name) : m.newPage(name);
    });
    const untagged = r.newPeople.some((p) => !p.tagged);
    toasts.push({ text: m.linked(items), status: untagged ? 'warning' : 'success' });
  }
  for (const { marker, steps } of r.fixed)
    toasts.push({ text: m.fixed(marker, describeSteps(m, steps)), status: 'success' });
  if (r.converted.length) {
    toasts.push({ text: m.converted(r.converted.map((c) => `#${c.marker} ${c.time}`)), status: 'success' });
  }
  if (r.duplicates.length) toasts.push({ text: m.duplicate(r.duplicates.map((o) => o.raw)), status: 'warning' });
  if (r.badTimes.length) toasts.push({ text: m.badTime(r.badTimes.map((o) => o.raw)), status: 'warning' });
  for (const { marker, failure } of r.switchedOff) {
    toasts.push({ text: m.switchedOff(marker, describeFailure(m, failure).join(' ')), status: 'warning' });
  }
  return toasts;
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

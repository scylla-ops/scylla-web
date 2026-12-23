// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  withGrantedEntry,
  withRevokedEntry,
  type AccessEntryEntity,
} from '../access-entry.entity.ts';

const entry = (actorId: string, role: string): AccessEntryEntity => ({
  actorId,
  actorKind: 'app',
  displayName: actorId,
  handle: '',
  role,
});
const change = { role: 'editor', actorId: 'bot' };

describe('a role change in the list of the roles on an object', () => {
  it('adds the role to an actor of the list, with the identity that the list has', () => {
    const list = [entry('bot', 'viewer'), entry('ada', 'owner')];

    expect(withGrantedEntry(list, change)).toEqual([...list, entry('bot', 'editor')]);
  });

  it('adds the first role of an actor that the list does not know', () => {
    expect(withGrantedEntry([], change)).toEqual([
      { actorId: 'bot', actorKind: '', displayName: '', handle: '', role: 'editor' },
    ]);
  });

  it('writes nothing for a role that the actor has', () => {
    const list = [entry('bot', 'editor')];

    expect(withGrantedEntry(list, change)).toBe(list);
  });

  it('takes back this role of this actor only', () => {
    const others = [entry('bot', 'viewer'), entry('ada', 'editor')];

    expect(withRevokedEntry([...others, entry('bot', 'editor')], change)).toEqual(others);
  });
});

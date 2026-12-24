// @vitest-environment node
import { describe, it, expect } from 'vitest';
import { createSecretsItems } from '@base/features/secret/presentation/presenters/secret-form.presenter.ts';

describe('createSecretsItems', () => {
  const [item] = createSecretsItems();
  const isRefused = (name: string) => !!item.validate?.(name, { name, value: '' });

  it('mirrors the backend secret-name rule: alphanumeric plus . _ -', () => {
    expect(isRefused('DATABASE_URL')).toBe(false);
    expect(isRefused('my.secret-name_1')).toBe(false);
  });

  it('rejects anything outside that charset (e.g. a space or a slash)', () => {
    expect(isRefused('DATABASE URL')).toBe(true);
    expect(isRefused('path/to/secret')).toBe(true);
  });

  it('declares the name, then the value', () => {
    expect(createSecretsItems().map(i => i.id)).toEqual(['name', 'value']);
  });
});

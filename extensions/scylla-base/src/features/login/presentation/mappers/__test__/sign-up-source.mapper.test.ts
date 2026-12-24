// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  signUpSourceOf,
  withoutSignUpSource,
  withSignUpSource,
} from '../sign-up-source.mapper.ts';

describe('signUpSourceOf', () => {
  it.each([
    ['a name', '?from=home-hero', 'home-hero'],
    ['a name among other parameters', '?utm=x&from=pricing-2&lang=fr', 'pricing-2'],
    ['1 character', '?from=a', 'a'],
    ['64 characters', `?from=${'a'.repeat(64)}`, 'a'.repeat(64)],
  ])('reads %s', (_case, search, source) => {
    expect(signUpSourceOf(search)).toBe(source);
  });

  it.each([
    ['no query', ''],
    ['no origin', '?next=home-hero'],
    ['an empty value', '?from='],
    ['65 characters', `?from=${'a'.repeat(65)}`],
    ['a tag', '?from=%3Cscript%3Ex'],
    ['upper case', '?from=Home-Hero'],
    ['a space', '?from=home+hero'],
    ['a new line at the end', '?from=home-hero%0A'],
    ['another alphabet', '?from=h%C3%A9ros'],
    ['two values', '?from=home-hero&from=pricing'],
    ['the same value two times', '?from=home-hero&from=home-hero'],
  ])('ignores %s', (_case, search) => {
    expect(signUpSourceOf(search)).toBeUndefined();
  });
});

describe('withSignUpSource', () => {
  it.each([
    ['/sign-up', '/sign-up?from=home-hero'],
    ['/sign-up#invitation=inv-42', '/sign-up?from=home-hero#invitation=inv-42'],
    ['/login?lang=fr#next=%2F%3Fa', '/login?lang=fr&from=home-hero#next=%2F%3Fa'],
  ])('puts the origin in the query of %s', (path, expected) => {
    expect(withSignUpSource(path, 'home-hero')).toBe(expected);
  });

  it('gives the path as it is with no origin', () => {
    expect(withSignUpSource('/login#next=%2F', undefined)).toBe('/login#next=%2F');
  });
});

describe('withoutSignUpSource', () => {
  it.each([
    ['?from=home-hero', ''],
    ['?a=1&from=Bad&b=2&from=x', '?a=1&b=2'],
    ['', ''],
  ])('removes each origin of "%s"', (search, expected) => {
    expect(withoutSignUpSource(search)).toBe(expected);
  });
});

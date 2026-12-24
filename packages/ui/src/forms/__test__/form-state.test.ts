// @vitest-environment node
import { describe, it, expect, expectTypeOf } from 'vitest';
import { formMessages } from '../form.messages.ts';
import { createFormState } from '../form.state.svelte.ts';
import { FormItemType, type FormItem } from '../scylla-form.struct.ts';

type Ids = 'username' | 'bio' | 'email';

const items: readonly FormItem<Ids>[] = [
  { id: 'username', type: FormItemType.Input, inputType: 'text', label: 'Username' },
  { id: 'bio', type: FormItemType.Input, inputType: 'text', label: 'Bio', optional: true },
  {
    id: 'email',
    type: FormItemType.Input,
    inputType: 'email',
    label: 'Email',
    pattern: '^[^@]+@[^@]+\\.[^@]+$',
  },
];

describe('createFormState', () => {
  it("seeds values from each item's defaultValue, or empty string when none", () => {
    const withDefaults: readonly FormItem<'a' | 'b'>[] = [
      { id: 'a', type: FormItemType.Input, inputType: 'text', label: 'A', defaultValue: 'hi' },
      { id: 'b', type: FormItemType.Input, inputType: 'text', label: 'B' },
    ];

    expect(createFormState(() => withDefaults).values).toEqual({ a: 'hi', b: '' });
  });

  it('updates only the targeted field on handleChange', () => {
    const form = createFormState(() => items);

    form.handleChange('username', 'ravenne');

    expect(form.values.username).toBe('ravenne');
    expect(form.values.bio).toBe('');
  });

  it('restores every field to its default on reset', () => {
    const form = createFormState(() => items);

    form.handleChange('username', 'ravenne');
    form.reset();

    expect(form.values).toEqual({ username: '', bio: '', email: '' });
  });

  it('refuses a submit while a required field is empty, and says it at the field', () => {
    const form = createFormState(() => items);

    expect(form.validate()).toBe(false);
    expect(form.errorOf('username')).toBe(formMessages.required);
    expect(form.errorOf('bio')).toBeUndefined();
  });

  it('refuses a required field that holds only spaces', () => {
    const form = createFormState(() => items);
    form.handleChange('username', '   ');
    form.handleChange('email', 'a@b.co');

    expect(form.validate()).toBe(false);
    expect(form.errorOf('username')).toBe(formMessages.required);
  });

  it('shows nothing under an empty field that lost the focus, until a submit', () => {
    const form = createFormState(() => items);

    form.touch('username');
    expect(form.errorOf('username')).toBeUndefined();

    form.validate();
    expect(form.errorOf('username')).toBe(formMessages.required);

    form.handleChange('username', 'ravenne');
    expect(form.errorOf('username')).toBeUndefined();
  });

  it('refuses a value that does not match its pattern', () => {
    const form = createFormState(() => items);
    form.handleChange('username', 'ravenne');
    form.handleChange('email', 'not-an-email');

    expect(form.validate()).toBe(false);
    expect(form.errorOf('email')).toBe(formMessages.notValid);

    form.handleChange('email', 'a@b.co');
    expect(form.validate()).toBe(true);
  });

  it('asks nothing of a field that the person cannot fill', () => {
    const locked: readonly FormItem<'token' | 'owner'>[] = [
      { id: 'token', type: FormItemType.Input, inputType: 'text', label: 'Token', readonly: true },
      { id: 'owner', type: FormItemType.Input, inputType: 'text', label: 'Owner', disabled: true },
    ];

    expect(createFormState(() => locked).validate()).toBe(true);
  });

  it('never pattern-checks a select, whose value comes from a closed list', () => {
    const selectItem: readonly FormItem<'plan'>[] = [
      {
        id: 'plan',
        type: FormItemType.Select,
        label: 'Plan',
        options: [{ label: 'Free', value: 'free' }],
        defaultValue: 'free',
      },
    ];

    expect(createFormState(() => selectItem).validate()).toBe(true);
  });

  it('re-reads the item declarations, so a form whose items arrive later validates against them', () => {
    let declarations: readonly FormItem<'name'>[] = [
      { id: 'name', type: FormItemType.Input, inputType: 'text', label: 'Name', optional: true },
    ];
    const form = createFormState(() => declarations);
    expect(form.validate()).toBe(true);

    declarations = [{ id: 'name', type: FormItemType.Input, inputType: 'text', label: 'Name' }];

    expect(form.validate()).toBe(false);
  });
});

describe('the validate messages', () => {
  const tooShort = { id: 'too-short', message: 'Too short' };
  const mismatch = { id: 'mismatch', message: 'Mismatch' };

  type PasswordIds = 'password' | 'confirm' | 'nickname';

  const passwordItems: readonly FormItem<PasswordIds>[] = [
    {
      id: 'password',
      type: FormItemType.Input,
      inputType: 'password',
      label: 'Password',
      validate: value => (value.length < 8 ? tooShort : undefined),
    },
    {
      id: 'confirm',
      type: FormItemType.Input,
      inputType: 'password',
      label: 'Confirm',
      validate: (value, values) => (value === values.password ? undefined : mismatch),
    },
    {
      id: 'nickname',
      type: FormItemType.Input,
      inputType: 'text',
      label: 'Nickname',
      optional: true,
      validate: () => tooShort,
    },
  ];

  it('hides the message of a field the user has not left yet', () => {
    const form = createFormState(() => passwordItems);

    form.handleChange('password', 'short');

    expect(form.errorOf('password')).toBeUndefined();
  });

  it('shows the message once the field lost the focus, and follows the value', () => {
    const form = createFormState(() => passwordItems);
    form.handleChange('password', 'short');

    form.touch('password');
    expect(form.errorOf('password')).toBe(tooShort);

    form.handleChange('password', 'long enough');
    expect(form.errorOf('password')).toBeUndefined();
  });

  it('gives a validator the other values, for a confirmation', () => {
    const form = createFormState(() => passwordItems);
    form.handleChange('password', 'long enough');
    form.handleChange('confirm', 'different');
    form.touch('confirm');

    expect(form.errorOf('confirm')).toBe(mismatch);
  });

  it('prefers the message of the field to the general one, also when it is empty', () => {
    const form = createFormState(() => passwordItems);

    form.validate();

    expect(form.errorOf('password')).toBe(tooShort);
    expect(form.errorOf('confirm')).toBe(formMessages.required);
  });

  it('shows every message after a submit try, and refuses it', () => {
    const form = createFormState(() => passwordItems);
    form.handleChange('password', 'short');

    expect(form.validate()).toBe(false);
    expect(form.errorOf('password')).toBe(tooShort);
    expect(form.errorOf('confirm')).toBe(mismatch);
  });

  it('accepts a submit when no validator objects', () => {
    const form = createFormState(() => passwordItems);
    form.handleChange('password', 'long enough');
    form.handleChange('confirm', 'long enough');

    expect(form.validate()).toBe(true);
  });

  it('never validates an empty optional field', () => {
    const form = createFormState(() => passwordItems);

    form.validate();

    expect(form.errorOf('nickname')).toBeUndefined();
  });

  it('hides the messages again on reset', () => {
    const form = createFormState(() => passwordItems);
    form.validate();

    form.reset();

    expect(form.errorOf('password')).toBeUndefined();
  });
});

/** Widening `TId` to `string` would pass every test above: pin the generic. */
describe('the id generic', () => {
  it('turns literal item ids into a typed values record', () => {
    const form = createFormState(() => items);

    expectTypeOf(form.values).toEqualTypeOf<Record<Ids, string>>();
    expectTypeOf(form.values.username).toEqualTypeOf<string>();
    // @ts-expect-error — 'nickname' was never declared as an item id.
    expectTypeOf(form.values.nickname);
  });

  it('rejects a change to an id the form does not declare', () => {
    const form = createFormState(() => items);

    expectTypeOf(form.handleChange).parameter(0).toEqualTypeOf<Ids>();
    // @ts-expect-error — same reason: the id is checked, not just the value.
    form.handleChange('nickname', 'x');
  });
});

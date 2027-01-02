import { createRawSnippet } from 'svelte';
import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { findFloating, render } from '@test/render.ts';
// The fixture pins the id generic.
import ScyllaForm from './ScyllaForm.props.fixture.svelte';
import ScyllaFormFixture from './ScyllaForm.fixture.svelte';
import ScyllaFormLabelEndFixture from './ScyllaFormLabelEnd.fixture.svelte';
import ScyllaFormSelectFixture from './ScyllaFormSelect.fixture.svelte';
import { items } from './form.fixture.ts';
import { FormItemType } from '../scylla-form.struct.ts';

/** The form moves the focus after a `tick`. */
const settled = () => new Promise(resolve => setTimeout(resolve));

describe('ScyllaForm', () => {
  it('renders a label and an input for each item', () => {
    render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByLabelText('Username')).toBeInTheDocument();
    expect(screen.getByLabelText('Bio (optional)')).toBeInTheDocument();
  });

  it('gives its input mode to a text field: a phone opens the keys of a number', () => {
    const count = { ...items[0], type: FormItemType.Input, inputType: 'text', inputmode: 'numeric' } as const;
    render(ScyllaForm, { items: [count], onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByLabelText('Username')).toHaveAttribute('inputmode', 'numeric');
  });

  it('says before the fields that they are required, except the optional ones', () => {
    render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByTestId('required-notice')).toHaveTextContent(
      'All fields are required, except those marked (optional).',
    );
  });

  it('says that all fields are required when none is optional', () => {
    const required = items.map(item => ({ ...item, optional: false }));
    render(ScyllaForm, { items: required, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByTestId('required-notice')).toHaveTextContent('All fields are required.');
  });

  it('says nothing about required fields when every field is optional', () => {
    const optional = items.map(item => ({ ...item, optional: true }));
    render(ScyllaForm, { items: optional, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.queryByTestId('required-notice')).not.toBeInTheDocument();
  });

  it('says nothing before a single field, which stays marked as required', () => {
    render(ScyllaForm, { items: items.slice(0, 1), onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.queryByTestId('required-notice')).not.toBeInTheDocument();
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-required', 'true');
  });

  it.each(['leading', 'trailing'])('counts the field of a %s part', part => {
    const color = createRawSnippet(() => ({ render: () => '<input aria-label="Color" />' }));
    render(ScyllaForm, { items: items.slice(0, 1), onSubmit: vi.fn(), [part]: color });

    expect(screen.getByTestId('required-notice')).toHaveTextContent('All fields are required.');
  });

  it('marks an optional field in its label, and a required one with aria-required', () => {
    render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-required', 'true');
    expect(screen.getByLabelText('Bio (optional)')).not.toHaveAttribute('aria-required');
  });

  it('does not mark a read-only field as required', () => {
    const readonly = items.map(item => ({ ...item, readonly: true, optional: false }));
    render(ScyllaForm, { items: readonly, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByLabelText('Username')).not.toHaveAttribute('aria-required');
    expect(screen.queryByTestId('required-notice')).not.toBeInTheDocument();
  });

  it('says on an empty submit which fields to fill, and focuses the first one', async () => {
    const onSubmit = vi.fn();
    render(ScyllaForm, { items, onSubmit, buttonLabel: 'Save' });
    const save = screen.getByRole('button', { name: 'Save' });
    expect(save).toBeEnabled();

    await userEvent.click(save);

    const username = screen.getByLabelText('Username');
    expect(username).toHaveAccessibleDescription('Fill in this field.');
    expect(username).toHaveAttribute('aria-invalid', 'true');
    await vi.waitFor(() => expect(username).toHaveFocus());
    expect(screen.getByLabelText('Bio (optional)')).not.toHaveAttribute('aria-invalid');
    expect(onSubmit).not.toHaveBeenCalled();

    await userEvent.type(username, 'ravenne');
    expect(username).not.toHaveAttribute('aria-invalid');
  });

  it('submits the current values, keyed by item id', async () => {
    const onSubmit = vi.fn();
    render(ScyllaForm, { items, onSubmit, buttonLabel: 'Save' });

    await userEvent.type(screen.getByLabelText('Username'), 'ravenne');
    await userEvent.type(screen.getByLabelText('Bio (optional)'), 'builds things');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ username: 'ravenne', bio: 'builds things' });
  });

  it('submits with an optional field left empty', async () => {
    const onSubmit = vi.fn();
    render(ScyllaForm, { items, onSubmit, buttonLabel: 'Save' });

    await userEvent.type(screen.getByLabelText('Username'), 'ravenne');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ username: 'ravenne', bio: '' });
  });

  it('disables every field while isPending', () => {
    render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save', isPending: true });

    expect(screen.getByLabelText('Username')).toBeDisabled();
    expect(screen.getByLabelText('Bio (optional)')).toBeDisabled();
    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-busy', 'true');
  });

  it('sends nothing on Enter while the call runs', async () => {
    const onSubmit = vi.fn();
    const { container, rerender } = render(ScyllaForm, { items, onSubmit, buttonLabel: 'Save' });
    await userEvent.type(screen.getByLabelText('Username'), 'ravenne');
    await rerender({ isPending: true });

    container.querySelector('form')?.requestSubmit();

    expect(onSubmit).not.toHaveBeenCalled();
  });

  describe('the focus after a call that Enter started', () => {
    /** Enter in the username, then the call takes the focus off the field, as a browser does. */
    const submitWithEnter = async () => {
      const view = render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save', errors: {} });
      const username = screen.getByLabelText('Username');
      await userEvent.type(username, 'ravenne{Enter}');
      await view.rerender({ isPending: true });
      // jsdom keeps the focus on a field that goes off, and its `blur` does nothing.
      const save = screen.getByRole('button', { name: 'Save' });
      save.focus();
      save.blur();
      expect(document.body).toHaveFocus();
      return { ...view, username };
    };

    it('goes back to the field when the form stays with no wrong field', async () => {
      const { username, rerender } = await submitWithEnter();

      await rerender({ isPending: false });

      await vi.waitFor(() => expect(username).toHaveFocus());
    });

    it('goes to the field that the server refuses, not to the one of Enter', async () => {
      const { rerender } = await submitWithEnter();

      await rerender({ isPending: false, errors: { bio: 'Taken' } });

      const bio = screen.getByLabelText('Bio (optional)');
      await vi.waitFor(() => expect(bio).toHaveFocus());
      await settled();
      expect(bio).toHaveFocus();
    });

    it('stays where the person moved it', async () => {
      const { rerender } = await submitWithEnter();
      const save = screen.getByRole('button', { name: 'Save' });
      save.focus();

      await rerender({ isPending: false });
      await settled();

      expect(save).toHaveFocus();
    });

    it('does not go back into a dialog that closes', async () => {
      const { container, rerender } = await submitWithEnter();
      container.setAttribute('data-state', 'closed');

      await rerender({ isPending: false });
      await settled();

      expect(document.body).toHaveFocus();
    });
  });

  it('autofocuses the first item only', () => {
    render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByLabelText('Username')).toHaveFocus();
  });

  it('lets a footer snippet replace the default submit row, and tells it that a submit was tried', async () => {
    render(ScyllaFormFixture);

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(screen.getByRole('button', { name: 'Try again' })).toBeEnabled();
  });

  it('passes isPending through to the footer snippet', () => {
    render(ScyllaFormFixture, { isPending: true });

    expect(screen.getByRole('button', { name: 'Save' })).toHaveAttribute('aria-disabled', 'true');
  });

  it('does not submit while an extra field is wrong, and focuses it after the items', async () => {
    const onSubmit = vi.fn();
    const { rerender } = render(ScyllaFormFixture, { onSubmit, extraValid: false });
    const terms = screen.getByLabelText('Terms');
    await userEvent.type(screen.getByLabelText('Username'), 'ravenne');
    expect(terms).not.toHaveAttribute('aria-invalid');

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await vi.waitFor(() => expect(terms).toHaveFocus());
    expect(onSubmit).not.toHaveBeenCalled();

    await rerender({ extraValid: true });
    await userEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(onSubmit).toHaveBeenCalledWith({ username: 'ravenne' });
  });

  it('leaves the checks to the app, never to the browser tooltip', () => {
    const { container } = render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(container.querySelector('form')).toHaveAttribute('novalidate');
  });

  it('gives each input its autocomplete value and its hint', () => {
    render(ScyllaForm, {
      items: [
        {
          id: 'username',
          type: FormItemType.Input,
          inputType: 'text',
          label: 'Username',
          autocomplete: 'username',
          description: 'A handle',
        },
        {
          id: 'bio',
          type: FormItemType.Input,
          inputType: 'text',
          label: 'Bio',
          optional: true,
          readonly: true,
        },
      ],
      onSubmit: vi.fn(),
      buttonLabel: 'Save',
    });

    const username = screen.getByLabelText('Username');
    expect(username).toHaveAttribute('autocomplete', 'username');
    expect(username).toHaveAccessibleDescription('A handle');
    expect(screen.getByLabelText('Bio')).toHaveAttribute('readonly');
  });

  it('shows the message of a wrong value when the field loses the focus', async () => {
    render(ScyllaForm, {
      items: [{ ...items[0], validate: () => ({ id: 'bad', message: 'Too short' }) }, items[1]],
      onSubmit: vi.fn(),
      buttonLabel: 'Save',
    });

    await userEvent.type(screen.getByLabelText('Username'), 'ra');
    expect(screen.queryByText('Too short')).not.toBeInTheDocument();

    await userEvent.tab();

    expect(screen.getByLabelText('Username')).toHaveAccessibleDescription('Too short');
    expect(screen.getByLabelText('Username')).toHaveAttribute('aria-invalid', 'true');
  });

  it('reserves no line under a field and opens the error line only when an error shows', async () => {
    const { container } = render(ScyllaForm, {
      items: [{ ...items[0], validate: () => ({ id: 'bad', message: 'Too short' }) }, items[1]],
      onSubmit: vi.fn(),
      buttonLabel: 'Save',
    });
    expect(container.querySelector('[data-slot="field-message"]')).toBeNull();
    expect(screen.queryByText('Too short')).not.toBeInTheDocument();

    await userEvent.type(screen.getByLabelText('Username'), 'ra');
    await userEvent.tab();

    expect(screen.getByText('Too short')).toBeInTheDocument();
  });

  it('does not submit while a value is wrong', async () => {
    const onSubmit = vi.fn();
    render(ScyllaForm, {
      items: [{ ...items[0], validate: () => ({ id: 'bad', message: 'Too short' }) }, items[1]],
      onSubmit,
      buttonLabel: 'Save',
    });

    await userEvent.type(screen.getByLabelText('Username'), 'ra');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).not.toHaveBeenCalled();
    expect(screen.getByText('Too short')).toBeInTheDocument();
  });

  it('shows a message from the server under its field after the submit, until the field changes', async () => {
    const { rerender } = render(ScyllaForm, {
      items,
      onSubmit: vi.fn(),
      buttonLabel: 'Save',
      errors: {},
    });
    const bio = screen.getByLabelText('Bio (optional)');
    await userEvent.type(screen.getByLabelText('Username'), 'grace');
    await userEvent.type(bio, 'one');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    await rerender({ errors: { bio: 'Taken' } });

    expect(bio).toHaveAccessibleDescription('Taken');
    await vi.waitFor(() => expect(bio).toHaveFocus());

    await userEvent.type(bio, '2');
    expect(bio).not.toHaveAttribute('aria-invalid');
  });

  it('does not take the focus when autofocus is off', () => {
    render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save', autofocus: false });

    expect(screen.getByLabelText('Username')).not.toHaveFocus();
  });

  it('gives the focus at the mount to the field that autofocus names, from the page that leaves', () => {
    render(ScyllaFormLabelEndFixture);

    expect(screen.getByLabelText('Street')).toHaveFocus();
  });

  it('gives the value of the field and the running call to the part at the end of its label', async () => {
    const { rerender } = render(ScyllaFormLabelEndFixture);
    const city = screen.getByLabelText('City');
    expect(city).toHaveAccessibleName('City');
    expect(screen.getByRole('button', { name: 'Clear Paris' })).toBeEnabled();

    await userEvent.type(city, 's');
    expect(screen.getByRole('button', { name: 'Clear Pariss' })).toBeEnabled();

    await rerender({ isPending: true });
    expect(screen.getByRole('button', { name: 'Clear Pariss' })).toBeDisabled();
  });

  it('starts again from the end of a label: no value, no message, the focus in its field', async () => {
    render(ScyllaFormLabelEndFixture, { errors: { city: 'Unknown' } });
    const city = screen.getByLabelText('City');
    const street = screen.getByLabelText('Street');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(street).toHaveAccessibleDescription('Fill in this field.');
    await userEvent.type(street, 'Rue');
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));
    expect(city).toHaveAccessibleDescription('Unknown');

    await userEvent.click(screen.getByRole('button', { name: /^Clear/ }));

    expect(city).toHaveValue('');
    expect(city).toHaveFocus();
    expect(street).toHaveValue('');
    for (const field of [city, street]) expect(field).not.toHaveAttribute('aria-invalid');
  });

  it('keeps the label alone in its field when nothing is at its end', () => {
    render(ScyllaForm, { items, onSubmit: vi.fn(), buttonLabel: 'Save' });

    expect(screen.getByText('Username').parentElement).toHaveAttribute('data-slot', 'field');
  });

  it('marks a select with no choice, and focuses it', async () => {
    const onSubmit = vi.fn();
    render(ScyllaFormSelectFixture, { onSubmit });

    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    const select = screen.getByRole('combobox');
    expect(select).toHaveAttribute('aria-invalid', 'true');
    await vi.waitFor(() => expect(select).toHaveFocus());
    expect(onSubmit).not.toHaveBeenCalled();
  });

  it('renders a select as a combobox, and submits the option chosen', async () => {
    const onSubmit = vi.fn();
    render(ScyllaFormSelectFixture, { onSubmit });

    await userEvent.click(screen.getByRole('combobox'));
    await userEvent.click(await findFloating('option', 'Pro'));
    await userEvent.click(screen.getByRole('button', { name: 'Save' }));

    expect(onSubmit).toHaveBeenCalledWith({ plan: 'pro' });
  });
});

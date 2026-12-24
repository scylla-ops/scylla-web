import { describe, it, expect, vi } from 'vitest';
import { screen } from '@testing-library/svelte';
import userEvent from '@testing-library/user-event';
import { render, getByHint } from '@test/render.ts';
import Identity from './Identity.svelte';
import IdentityBadge from './IdentityBadge.svelte';

const avatarOf = (container: HTMLElement) => container.querySelector('[data-kind]');

describe('Identity', () => {
  it('shows the display name, the email and the initials', () => {
    const { container } = render(Identity, {
      profile: { username: 'ada', displayName: 'Ada Lovelace', email: 'ada@example.com' },
    });

    expect(screen.getByText('Ada Lovelace')).toBeInTheDocument();
    expect(screen.getByText('ada@example.com')).toBeInTheDocument();
    expect(avatarOf(container)).toHaveTextContent('AL');
    expect(avatarOf(container)).toHaveAttribute('data-kind', 'person');
  });

  it('shows the username and the handle when there is no display name and no email', () => {
    render(Identity, { profile: { username: 'ravenne' } });

    expect(screen.getByText('ravenne')).toBeInTheDocument();
    expect(screen.getByText('@ravenne')).toBeInTheDocument();
  });

  it('keeps the full name reachable as a title, since the line truncates', () => {
    render(Identity, { profile: { username: 'a-very-long-service-account-name' } });

    expect(getByHint('a-very-long-service-account-name')).toBeInTheDocument();
  });

  it('wraps a long name to two lines in a row of a list, and keeps it on one line elsewhere', () => {
    const profile = { username: 'ac', displayName: 'Anne-Charlotte de La Rochefoucauld-Montbel' };
    const nameClasses = () => screen.getByText(profile.displayName).classList;

    const { unmount } = render(Identity, { profile });
    expect(nameClasses()).toContain('line-clamp-2');
    // A cell of a table does not wrap by default.
    expect(nameClasses()).toContain('whitespace-normal');
    unmount();

    render(Identity, { profile, format: 'cell' });
    expect(nameClasses()).toContain('truncate');
  });

  it('shows a missing user as "Deleted user", with no second line', () => {
    const { container } = render(Identity, { profile: undefined });

    expect(screen.getByText('Deleted user')).toBeInTheDocument();
    expect(container.querySelectorAll('[data-hint]')).toHaveLength(1);
    expect(avatarOf(container)).toHaveAttribute('data-kind', 'missing');
  });

  it('shows a user that the page cannot read as "Unknown user" on request', () => {
    render(Identity, { profile: undefined, missing: 'unknown' });

    expect(screen.getByText('Unknown user')).toBeInTheDocument();
    expect(screen.queryByText('Deleted user')).not.toBeInTheDocument();
  });

  it('names a runner as a runner, with the avatar of a machine and no handle', () => {
    const { container } = render(Identity, {
      profile: { username: '', displayName: 'build-runner-01' },
      kind: 'runner',
    });

    expect(screen.getByText('build-runner-01')).toBeInTheDocument();
    expect(screen.getByText('Runner')).toBeInTheDocument();
    expect(avatarOf(container)).toHaveAttribute('data-kind', 'runner');
    expect(avatarOf(container)).not.toHaveTextContent('B');
  });

  it('names another app as an app in the one-line format', () => {
    const { container } = render(Identity, {
      profile: { username: '', displayName: 'github-ci' },
      kind: 'app',
      format: 'cell',
    });

    expect(screen.getByText('github-ci')).toBeInTheDocument();
    expect(screen.getByText('App')).toBeInTheDocument();
    expect(avatarOf(container)).toHaveAttribute('data-kind', 'app');
  });

  it('marks the person who reads the page with "You"', () => {
    const { container } = render(Identity, {
      profile: { username: 'seb', displayName: 'Sébastien Martin' },
      self: true,
    });

    expect(screen.getByText('You')).toBeInTheDocument();
    expect(avatarOf(container)).toHaveAttribute('data-kind', 'self');
  });
});

describe('Identity in a sentence and in a chip', () => {
  it('names the reader "You" in a sentence, with the small avatar of a person', () => {
    const { container } = render(Identity, {
      profile: { username: 'seb', displayName: 'Sébastien Martin' },
      self: true,
      format: 'mention',
    });

    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.queryByText('Sébastien Martin')).not.toBeInTheDocument();
    expect(avatarOf(container)).toHaveAttribute('data-kind', 'self');
    expect(avatarOf(container)).toHaveTextContent(/^S$/);
  });

  it('shows the machine in a sentence with its own avatar', () => {
    const { container } = render(Identity, {
      profile: { username: '', displayName: 'build-runner-01' },
      kind: 'runner',
      format: 'mention',
    });

    expect(screen.getByText('build-runner-01')).toBeInTheDocument();
    expect(avatarOf(container)).toHaveAttribute('data-kind', 'runner');
  });

  it('removes a chip with its button, named after the actor', async () => {
    const onRemove = vi.fn();
    const { container } = render(Identity, {
      profile: { username: '', displayName: 'build-runner-01' },
      kind: 'runner',
      format: 'chip',
      onRemove,
    });

    expect(avatarOf(container)).toHaveAttribute('data-kind', 'runner');
    await userEvent.click(screen.getByRole('button', { name: 'Remove build-runner-01' }));

    expect(onRemove).toHaveBeenCalledOnce();
  });

  it('has no remove button on a chip that cannot go', () => {
    render(Identity, { profile: { username: 'ada' }, format: 'chip' });

    expect(screen.getByText('ada')).toBeInTheDocument();
    expect(screen.queryByRole('button')).not.toBeInTheDocument();
  });
});

describe('IdentityBadge, beside the title of the page of an actor', () => {
  it('shows the handle of a person', () => {
    render(IdentityBadge, { profile: { username: 'marie', displayName: 'Marie Dupont' } });

    expect(screen.getByText('@marie')).toBeInTheDocument();
  });

  it('names a runner as a runner', () => {
    render(IdentityBadge, {
      profile: { username: '', displayName: 'build-runner-01' },
      kind: 'runner',
    });

    expect(screen.getByText('Runner')).toBeInTheDocument();
  });

  it('marks the reader with "You" in place of the handle', () => {
    render(IdentityBadge, {
      profile: { username: 'seb', displayName: 'Sébastien Martin' },
      self: true,
    });

    expect(screen.getByText('You')).toBeInTheDocument();
    expect(screen.queryByText('@seb')).not.toBeInTheDocument();
  });
});

import { describe, it, expect, vi, beforeAll, beforeEach, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render, withRegistry, withQueryClient, withWidgetInjections } from '@test/render.ts';
import { installTestNavigator } from '@test/navigator.ts';
import type { LoginRepository } from '@base/features/login/domain/repository/login.repository.ts';
import { loginPoints } from '@base/features/login/presentation/login.points.ts';
import { knownAddress } from '../known-address.state.svelte.ts';
import LoginPage from './Login.page.svelte';

/**
 * The reference case of the widget mechanism: a cloud-like extension turns the identifier field
 * into an email field and adds a sign-up link below the form, through the login page's own
 * widget points — with no change to `Login.page.svelte` or `LoginForm.svelte` for this test.
 */

const probe = () => import('./SignUpLinkProbe.fixture.svelte');

let teardown: Array<() => void> = [];

beforeAll(async () => {
  await probe();
});

beforeEach(() => {
  teardown = [];
});

afterEach(() => {
  knownAddress.forget();
  teardown.forEach(restore => restore());
});

const setUp = () => {
  const cache = withQueryClient();
  const login = vi.fn().mockResolvedValue(undefined);
  const loginRepository: LoginRepository = {
    login,
    requestPasswordReset: vi.fn(),
    resetPassword: vi.fn(),
    listSignInMethods: vi.fn().mockResolvedValue({ providers: [], signUpMode: 'closed' }),
    signUp: vi.fn(),
    verifyEmail: vi.fn(),
    resendVerificationEmail: vi.fn(),
    pendingLink: vi.fn(),
    linkPendingIdentity: vi.fn(),
    termsStatus: vi.fn(),
    acceptTerms: vi.fn(),
  };
  const restoreRegistry = withRegistry({ login: { loginRepository } });
  const testNavigator = installTestNavigator();
  teardown.push(cache.restore, restoreRegistry, testNavigator.restore);
};

describe('Login.page with widget injections', () => {
  it('shows the overridden label and placeholder, and patches the field', async () => {
    setUp();
    knownAddress.remember('ada@example.com');
    teardown.push(
      withWidgetInjections({
        'email-login': [
          loginPoints.texts.override({
            identifier: { id: 'cloud.email', message: 'Email' },
            identifierPlaceholder: { id: 'cloud.email-placeholder', message: 'you@example.com' },
            description: {
              id: 'cloud.description',
              message: 'Enter your email and your password.',
            },
          }),
          loginPoints.fields.patch(fields =>
            fields.map(field =>
              field.id === 'identifier' && field.type === 'input'
                ? { ...field, inputType: 'email' as const }
                : field,
            ),
          ),
        ],
      }),
    );

    render(LoginPage);

    const field = await screen.findByLabelText('Email');
    expect(field).toHaveAttribute('type', 'email');
    expect(field).toHaveAttribute('placeholder', 'you@example.com');
    // The patch keeps the known address and the button that clears it.
    expect(field).toHaveValue('ada@example.com');
    expect(screen.getByRole('button', { name: 'Not you? Clear the address' })).toBeInTheDocument();
    expect(screen.getByText('Enter your email and your password.')).toBeInTheDocument();
  });

  it('renders a component injected into the footer zone, below the form', async () => {
    setUp();
    teardown.push(
      withWidgetInjections({ 'sign-up-link': [loginPoints.footer.inject({ component: probe })] }),
    );

    render(LoginPage);

    await screen.findByTestId('sign-up-link-probe');
  });

  it('renders exactly as it does with no injection installed', () => {
    setUp();

    render(LoginPage);

    expect(screen.getByLabelText('Email or username')).toHaveAttribute('type', 'text');
    expect(screen.queryByTestId('sign-up-link-probe')).not.toBeInTheDocument();
  });
});

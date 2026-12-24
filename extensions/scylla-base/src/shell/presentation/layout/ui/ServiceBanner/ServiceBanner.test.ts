import { describe, it, expect, vi, afterEach } from 'vitest';
import { screen } from '@testing-library/svelte';
import { render } from '@test/render.ts';
import { serviceStatus } from '@platform/grpc';
import ServiceBanner from './ServiceBanner.svelte';

afterEach(() => {
  serviceStatus.unavailable = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const grpcAnswer = () =>
  new Response(null, { headers: { 'content-type': 'application/grpc-web+proto' } });

describe('ServiceBanner', () => {
  it('shows nothing while the service answers', () => {
    render(ServiceBanner);

    expect(screen.queryByRole('alert')).not.toBeInTheDocument();
  });

  it('shows one banner in an outage, and reloads the page when the API answers again', async () => {
    vi.useFakeTimers();
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const fetch = vi
      .fn()
      .mockResolvedValueOnce(new Response('<html>', { headers: { 'content-type': 'text/html' } }))
      .mockResolvedValue(grpcAnswer());
    vi.stubGlobal('fetch', fetch);
    serviceStatus.unavailable = true;
    render(ServiceBanner);

    expect(await screen.findByRole('alert')).toHaveTextContent(/service unavailable/i);

    await vi.advanceTimersByTimeAsync(5000);
    expect(reload).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(5000);
    expect(reload).toHaveBeenCalledOnce();
  });

  it('asks one time only to reload a page that keeps its unsaved work', async () => {
    vi.useFakeTimers();
    // The person cancels the question of the browser: the call ends, and the page stays.
    const reload = vi.fn();
    vi.stubGlobal('location', { ...window.location, reload });
    const fetch = vi.fn().mockResolvedValue(grpcAnswer());
    vi.stubGlobal('fetch', fetch);
    serviceStatus.unavailable = true;
    render(ServiceBanner);

    await vi.advanceTimersByTimeAsync(30_000);

    expect(reload).toHaveBeenCalledOnce();
    expect(fetch).toHaveBeenCalledOnce();
    expect(serviceStatus.unavailable).toBe(false);
  });
});

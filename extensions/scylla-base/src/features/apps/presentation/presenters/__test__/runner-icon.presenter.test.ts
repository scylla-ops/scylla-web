// @vitest-environment node
import { describe, it, expect } from 'vitest';
import {
  runnerIconChange,
  runnerIconChoice,
  runnerProfile,
  defaultAppIcon,
} from '../runner-icon.presenter.ts';

describe('runnerProfile', () => {
  it('shows the image, or the glyph in its color, that an admin chose', () => {
    const image = runnerProfile({ name: 'grok_vps', icon: { kind: 'image', imageId: 'img-1' } });
    const glyph = runnerProfile({
      name: 'scylla-ci',
      icon: { kind: 'glyph', name: 'cpu', color: '#A1B2C3' },
    });

    expect(image).toEqual({ username: '', displayName: 'grok_vps', avatarUrl: '/images/img-1' });
    expect(glyph).toEqual({
      username: '',
      displayName: 'scylla-ci',
      avatarGlyph: 'cpu',
      avatarColor: '#A1B2C3',
    });
  });

  it('gives a glyph with no color the color of a runner, and no icon the default look', () => {
    const plain = runnerProfile({ name: 'a', icon: { kind: 'glyph', name: 'server' } });

    expect(plain.avatarColor).toBe('info');
    expect(runnerProfile({ name: 'mac-mini' })).toEqual({ username: '', displayName: 'mac-mini' });
  });

  it('gives a glyph with no color of another app the grey of an app', () => {
    const app = runnerProfile({ name: 'ci', runner: false, icon: { kind: 'glyph', name: 'key' } });

    expect(app.avatarColor).toBe('muted-foreground');
  });
});

describe('defaultAppIcon', () => {
  it('is a bot in the color of the information for a runner, and grey blocks for an app', () => {
    expect(defaultAppIcon(true)).toEqual({ glyph: 'bot', color: 'info' });
    expect(defaultAppIcon(false)).toEqual({ glyph: 'blocks', color: 'muted-foreground' });
  });
});

describe('runnerIconChoice', () => {
  it('opens the picker on the icon of the runner', () => {
    expect(runnerIconChoice(undefined)).toEqual({ kind: 'default' });
    expect(runnerIconChoice({ kind: 'glyph', name: 'server', color: 'chart-3' })).toEqual({
      kind: 'glyph',
      name: 'server',
      color: 'chart-3',
    });
    expect(runnerIconChoice({ kind: 'image', imageId: 'img-1' })).toEqual({
      kind: 'image',
      url: '/images/img-1',
    });
  });
});

describe('runnerIconChange', () => {
  it('sends a glyph, the bytes of a new image, or the default icon', async () => {
    const file = new File([new Uint8Array([1, 2])], 'a.png', { type: 'image/png' });
    const image = { kind: 'image', imageId: 'img-1' } as const;

    expect(await runnerIconChange({ kind: 'glyph', name: 'cpu', color: 'chart-5' }, undefined)).toEqual(
      { kind: 'glyph', name: 'cpu', color: 'chart-5' },
    );
    expect(await runnerIconChange({ kind: 'image', url: 'blob:1', file }, undefined)).toEqual({
      kind: 'image',
      data: new Uint8Array([1, 2]),
    });
    expect(await runnerIconChange({ kind: 'default' }, image)).toEqual({ kind: 'default' });
  });

  it('changes nothing for the image that the runner has, or the default icon that it has', async () => {
    const image = { kind: 'image', imageId: 'img-1' } as const;

    expect(await runnerIconChange({ kind: 'image', url: '/images/img-1' }, image)).toBeUndefined();
    expect(await runnerIconChange({ kind: 'default' }, undefined)).toBeUndefined();
  });
});

describe('a glyph avatar of an app', () => {
  const avatar = {
    shape: 'variant03',
    glyph: { colors: ['#ffffff'], fill: 'solid', angle: 0 },
    background: { colors: ['#4338ca'], fill: 'solid', angle: 0 },
    flip: 'none',
    rotate: 0,
    scale: 100,
  } as const;
  const icon = { kind: 'image', imageId: 'img-1', glyph: avatar } as const;

  it('opens the picker on its options, and shows as the image that the server drew', () => {
    expect(runnerIconChoice(icon)).toEqual({ kind: 'avatar', avatar });
    expect(runnerProfile({ name: 'ci', icon }).avatarUrl).toBe('/images/img-1');
  });

  it('sends a new avatar, and nothing for the avatar that the app has', async () => {
    const turned = { ...avatar, rotate: 30 };

    expect(await runnerIconChange({ kind: 'avatar', avatar: turned }, icon)).toEqual({
      kind: 'avatar',
      avatar: turned,
    });
    expect(await runnerIconChange({ kind: 'avatar', avatar }, undefined)).toEqual({
      kind: 'avatar',
      avatar,
    });
    expect(await runnerIconChange({ kind: 'avatar', avatar }, icon)).toBeUndefined();
  });
});

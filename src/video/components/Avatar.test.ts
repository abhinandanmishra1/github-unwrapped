import { describe, expect, it } from 'vitest';
import { avatarContent, initialsOf } from './Avatar';

describe('avatarContent', () => {
  it('never shows an image for an empty URL, even if a previous URL had loaded', () => {
    expect(avatarContent('', 'loaded', false)).toBe('initials');
  });

  it('shows the image only when it loaded and has not broken', () => {
    expect(avatarContent('https://example.com/a.png', 'loaded', false)).toBe('image');
    expect(avatarContent('https://example.com/a.png', 'loaded', true)).toBe('initials');
    expect(avatarContent('https://example.com/a.png', 'failed', false)).toBe('initials');
    expect(avatarContent('https://example.com/a.png', 'loading', false)).toBe('pending');
  });
});

describe('initialsOf', () => {
  it('takes first and last word initials, or the first two letters of one word', () => {
    expect(initialsOf('Octo Sample')).toBe('OS');
    expect(initialsOf('octo-sample-user')).toBe('OU');
    expect(initialsOf('quiet')).toBe('QU');
    expect(initialsOf('   ')).toBe('?');
  });
});

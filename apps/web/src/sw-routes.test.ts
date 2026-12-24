import { describe, expect, it } from 'vitest';

import {
  isAppNavigation,
  isCacheableCover,
  isCoverImage,
  isNeverHandled,
  withoutManifest,
} from './sw-routes';

const ORIGIN = 'https://lendshelf.web.app';
const nav = { mode: 'navigate', method: 'GET' } as const;
const get = { method: 'GET' } as const;
const u = (s: string) => new URL(s);

describe('service worker routes', () => {
  it.each([
    'https://firestore.googleapis.com/google.firestore.v1.Firestore/Listen/channel?x=1',
    'https://identitytoolkit.googleapis.com/v1/accounts:sendVerificationCode?key=k',
    'https://securetoken.googleapis.com/v1/token?key=k',
    'https://asia-south1-lendshelf-dev.cloudfunctions.net/lookupBook',
    'https://lookupbook-abc123-el.a.run.app/',
    'https://www.google.com/recaptcha/api.js',
    'https://www.gstatic.com/recaptcha/releases/x/recaptcha__en.js',
    'https://lendshelf-dev.firebaseapp.com/__/auth/iframe',
    'https://lendshelf.web.app/__/auth/handler',
  ])('never handles %s', (url) => {
    expect(isNeverHandled(u(url))).toBe(true);
    expect(isAppNavigation(nav, u(url), ORIGIN)).toBe(false);
    expect(isCoverImage(get, u(url))).toBe(false);
  });

  it('handles page loads on our origin only', () => {
    expect(isAppNavigation(nav, u(`${ORIGIN}/`), ORIGIN)).toBe(true);
    expect(isAppNavigation(nav, u(`${ORIGIN}/?source=pwa`), ORIGIN)).toBe(true);
    expect(isAppNavigation(nav, u(`${ORIGIN}/loan/abc`), ORIGIN)).toBe(true);
    expect(isAppNavigation(nav, u('https://example.com/'), ORIGIN)).toBe(false);
    expect(isAppNavigation({ mode: 'cors', method: 'GET' }, u(`${ORIGIN}/`), ORIGIN)).toBe(false);
    expect(isAppNavigation({ mode: 'navigate', method: 'POST' }, u(`${ORIGIN}/`), ORIGIN)).toBe(
      false
    );
  });

  it.each([
    'https://covers.openlibrary.org/b/id/123-M.jpg',
    'https://books.google.com/books/content?id=abc&printsec=frontcover&img=1',
    'https://lh3.googleusercontent.com/abc=w200',
    'https://firebasestorage.googleapis.com/v0/b/bucket/o/covers%2Fa.jpg?alt=media&token=t',
  ])('caches the cover %s', (url) => {
    expect(isCoverImage(get, u(url))).toBe(true);
  });

  it('leaves Storage metadata, uploads and other hosts alone', () => {
    expect(
      isCoverImage(get, u('https://firebasestorage.googleapis.com/v0/b/bucket/o/covers%2Fa.jpg'))
    ).toBe(false);
    expect(
      isCoverImage(
        { method: 'POST' },
        u('https://firebasestorage.googleapis.com/v0/b/bucket/o?alt=media')
      )
    ).toBe(false);
    expect(isCoverImage(get, u('https://openlibrary.org/search.json?q=x'))).toBe(false);
    expect(isCoverImage(get, u('http://covers.openlibrary.org/b/id/1-M.jpg'))).toBe(false);
  });

  it('keeps 200 and opaque cover responses only', () => {
    expect(isCacheableCover({ status: 200 })).toBe(true);
    expect(isCacheableCover({ status: 0 })).toBe(true);
    expect(isCacheableCover({ status: 404 })).toBe(false);
    expect(isCacheableCover({ status: 302 })).toBe(false);
  });
});

describe('withoutManifest', () => {
  it('leaves the web app manifest to the network', () => {
    expect(
      withoutManifest([
        'index.html',
        { url: 'manifest.webmanifest', revision: 'a' },
        { url: 'assets/index-1.js', revision: null },
      ])
    ).toEqual(['index.html', { url: 'assets/index-1.js', revision: null }]);
  });
});

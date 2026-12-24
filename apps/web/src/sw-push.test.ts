import { describe, expect, it } from 'vitest';

import { hrefFromNotification, notificationFor, pushData } from './sw-push';

describe('notificationFor', () => {
  it('reads an FCM data message and opens the loan', () => {
    const n = notificationFor({
      from: '123',
      data: {
        title: 'Borrow request',
        body: 'Ravi would like to borrow Dune.',
        type: 'loanRequested',
        loanId: 'L1',
      },
    });
    expect(n.title).toBe('Borrow request');
    expect(n.options).toMatchObject({
      body: 'Ravi would like to borrow Dune.',
      icon: '/pwa-192x192.png',
      badge: '/notification-badge.png',
      tag: 'L1',
      data: { href: '/loan/L1' },
    });
    expect(n.badge).toBeNull();
  });

  it('takes a flat object, routes copies and reads a badge count', () => {
    const n = notificationFor({
      title: 'Back',
      body: 'b',
      type: 'itemBack',
      itemId: 'I9',
      loanId: 'L2',
      badge: '3',
    });
    expect(n.options.data.href).toBe('/copy/I9');
    expect(n.badge).toBe(3);
  });

  it('falls back to Loans and a default title', () => {
    const n = notificationFor(null);
    expect(n.title).toBe('LendShelf');
    expect(n.options.data.href).toBe('/loans');
    expect(n.options.tag).toBe('/loans');
    expect(notificationFor({ data: { badge: 'x' } }).badge).toBeNull();
  });

  it('keeps only string fields', () => {
    expect(pushData({ data: { a: 'x', b: 1 } })).toEqual({ a: 'x' });
  });
});

describe('hrefFromNotification', () => {
  const origin = 'https://lendshelf.web.app';
  it('stays on our origin', () => {
    expect(hrefFromNotification({ href: '/loan/L1' }, origin)).toBe(`${origin}/loan/L1`);
    expect(hrefFromNotification({ href: 'https://evil.example/' }, origin)).toBe(`${origin}/loans`);
    expect(hrefFromNotification(undefined, origin)).toBe(`${origin}/loans`);
  });
});

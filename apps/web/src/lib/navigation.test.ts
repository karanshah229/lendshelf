import { pathToUrl } from '@lendshelf/core/platform';

import { gateRedirect } from '@/gate';

describe('pathToUrl', () => {
  it('fills route params and puts the rest in the query', () => {
    expect(pathToUrl({ pathname: '/loan/[loanId]', params: { loanId: 'abc', review: '1' } })).toBe(
      '/loan/abc?review=1'
    );
    expect(pathToUrl('/browse/available')).toBe('/browse/available');
  });
});

describe('gateRedirect', () => {
  it('sends each sign-in step to its page', () => {
    expect(gateRedirect('auth', '/loans')).toBe('/phone');
    expect(gateRedirect('auth', '/code')).toBeNull();
    expect(gateRedirect('name', '/')).toBe('/name');
    expect(gateRedirect('contacts', '/me')).toBe('/contacts');
    expect(gateRedirect('app', '/phone')).toBe('/');
    expect(gateRedirect('app', '/loan/x')).toBeNull();
  });

  it('lets anyone read the privacy policy', () => {
    expect(gateRedirect('auth', '/privacy')).toBeNull();
  });
});

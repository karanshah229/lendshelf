import { errorMessage, isNetworkError } from '../errors';

/** What the web Functions SDK throws: code + message with the HTTP status appended. */
const fnError = (code: string, message: string) => Object.assign(new Error(message), { code });

describe('catalogue outages (QA Pixel C)', () => {
  it('says the catalogue is slow, not that the user is offline', () => {
    const e = Object.assign(
      fnError('functions/unavailable', 'The book catalogue isn’t responding'),
      {
        details: { reason: 'catalogue' },
      }
    );
    expect(isNetworkError(e)).toBe(false);
    expect(errorMessage(e)).toMatch(/book catalogue isn’t responding.*add the book by hand/);
  });

  it('still treats a plain unavailable as a connection problem', () => {
    expect(isNetworkError(fnError('functions/unavailable', 'unavailable'))).toBe(true);
  });
});

describe('errorMessage (QA B3: never codes or "[400]")', () => {
  it('drops only a final one-to-three digit status', () => {
    const msg = (m: string) => errorMessage(fnError('functions/invalid-argument', m));
    expect(msg('Bad input [400]')).toBe('Bad input');
    expect(msg('Bad input [400]  \n')).toBe('Bad input');
    expect(msg('Bad input[400]')).toBe('Bad input');
    expect(msg('Bad input [1]')).toBe('Bad input');
    expect(msg('Bad input [4000]')).toBe('Bad input [4000]');
    expect(msg('Bad input [40a]')).toBe('Bad input [40a]');
    expect(msg('Bad input [] ')).toBe('Bad input []');
    expect(msg('Bad [400] input')).toBe('Bad [400] input');
    expect(msg('Bad input [400] [500]')).toBe('Bad input [400]');
    expect(msg('[functions/x] Bad input [400]')).toBe('Bad input');
    expect(msg('[400]')).toBe('Something went wrong. Please try again.');
    expect(msg('   ')).toBe('Something went wrong. Please try again.');
    expect(msg('Bad' + ' '.repeat(20000) + '[400]')).toBe('Bad');
  });

  it('drops the web SDK status suffix and rewrites loan-state errors in words', () => {
    expect(
      errorMessage(
        fnError(
          'functions/failed-precondition',
          'Can’t decline this request: this loan is already cancelled. [400]'.replace('’', "'")
        )
      )
    ).toBe('This request was cancelled.');
    expect(
      errorMessage(
        fnError(
          'functions/failed-precondition',
          'This request expired (requests last 7 days). [400]'
        )
      )
    ).toBe('This request expired (requests last 7 days).');
    expect(errorMessage(fnError('functions/not-found', 'Loan not found. [404]'))).toBe(
      'Loan not found.'
    );
  });

  it('maps codes without a user message to plain words', () => {
    expect(errorMessage(fnError('functions/permission-denied', 'permission-denied [403]'))).toBe(
      'You can’t do that any more.'
    );
    expect(
      errorMessage(
        fnError('functions/failed-precondition', 'Backend error status: FAILED_PRECONDITION [400]')
      )
    ).toBe('This has changed since you opened it.');
    expect(errorMessage(fnError('functions/already-exists', 'already-exists [409]'))).toBe(
      'That’s already done.'
    );
    for (const m of [
      errorMessage(fnError('functions/not-found', 'not-found [404]')),
      errorMessage(fnError('functions/internal', 'internal [500]')),
    ]) {
      expect(m).not.toMatch(/\[\d+\]|not-found|internal/);
    }
  });

  it('a failed fetch (status 0) is a connection problem, not "our side"', () => {
    const e = fnError('functions/internal', 'internal [0]');
    expect(isNetworkError(e)).toBe(true);
    expect(errorMessage(e)).toBe('Can’t reach LendShelf. Check your connection and try again.');
    expect(isNetworkError(fnError('functions/internal', 'internal [500]'))).toBe(false);
    expect(isNetworkError(fnError('functions/failed-precondition', 'x [400]'))).toBe(false);
  });
});

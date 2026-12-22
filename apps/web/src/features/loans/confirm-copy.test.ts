import { confirmCopy } from './confirm-copy';

describe('confirmCopy', () => {
  const loan = { title: 'Sapiens', status: 'active' as const, borrowerUid: 'ravi' };

  it('warns when the borrower hasn’t said it’s back', () => {
    const c = confirmCopy('gotItBack', loan, 'Ravi Menon');
    expect(c.title).toBe('Got “Sapiens” back from Ravi?');
    expect(c.description).toMatch(/^Ravi hasn’t said they returned it/);
    expect(c.confirm).toBe('Yes, it’s back');
  });

  it('skips the warning for a borrower who isn’t on LendShelf', () => {
    const c = confirmCopy('gotItBack', { ...loan, borrowerUid: null }, 'Ravi');
    expect(c.description).toBe('It goes back on your shelf and the loan closes.');
  });

  it('marks cancelling a request as destructive', () => {
    const c = confirmCopy('cancelRequest', loan, 'Asha');
    expect(c).toMatchObject({ confirm: 'Cancel request', cancel: 'Keep it', destructive: true });
  });

  it('asks the borrower before marking returned', () => {
    expect(confirmCopy('markReturned', loan, 'Asha')).toMatchObject({
      title: 'Did you give “Sapiens” back to Asha?',
      confirm: 'Yes, I’ve returned it',
      cancel: 'Not yet',
    });
  });
});

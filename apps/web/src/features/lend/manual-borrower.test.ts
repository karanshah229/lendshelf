import { checkManualBorrower, splitSearch } from './manual-borrower';

describe('splitSearch', () => {
  it('treats a mostly-digit search as a number', () => {
    expect(splitSearch(' +91 98450 12345 ')).toEqual({ name: '', phone: '+91 98450 12345' });
    expect(splitSearch('Asha')).toEqual({ name: 'Asha', phone: '' });
  });
});

describe('checkManualBorrower', () => {
  it('needs a name', () => {
    expect(checkManualBorrower('  ', '', 'IN').errors).toEqual({ name: 'Enter their name.' });
  });

  it('limits the name to 60 characters', () => {
    expect(checkManualBorrower('a'.repeat(61), '', 'IN').errors?.name).toBe(
      'That name is too long.'
    );
  });

  it('checks the number only when one is given', () => {
    expect(checkManualBorrower('Asha', '12', 'IN').errors?.phone).toMatch(/doesn’t look right/);
    expect(checkManualBorrower('  Asha   Rao ', '', 'IN').borrower).toEqual({
      name: 'Asha Rao',
      phone: null,
      uid: null,
    });
  });

  it('normalises a local number to E.164', () => {
    expect(checkManualBorrower('Asha', '98450 12345', 'IN').borrower?.phone).toBe('+919845012345');
  });
});

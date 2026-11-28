import { syncShown, typedShown, type ShownValue } from '@/components/ui/shown-value';

// Android, 28 Nov 2026: typing "abc" in the middle of a prefilled field in a dialog came out as
// "cba". The dialog's portal hands the new `value` to the field one render late; the field must
// keep showing what was typed in the meantime.

const start: ShownValue = { seen: 'Indiranagar', shown: 'Indiranagar' };

describe('a field shows typed text before its value catches up', () => {
  it('keeps the typed text while the value prop is still the old one', () => {
    const typed = typedShown(start, 'Indiraanagar');
    expect(syncShown(typed, 'Indiranagar').shown).toBe('Indiraanagar');
  });

  it('takes the value once it arrives, with nothing to change', () => {
    const typed = typedShown(start, 'Indiraanagar');
    const caughtUp = syncShown(typed, 'Indiraanagar');
    expect(caughtUp).toEqual({ seen: 'Indiraanagar', shown: 'Indiraanagar' });
  });

  it('keeps every keystroke in order across late updates', () => {
    let s = start;
    let value = 'Indiranagar';
    for (const next of ['Indiraanagar', 'Indiraabnagar', 'Indiraabcnagar']) {
      s = typedShown(s, next);
      s = syncShown(s, value); // the render before the portal passes the new value on
      expect(s.shown).toBe(next);
      value = next;
      s = syncShown(s, value);
      expect(s.shown).toBe(next);
    }
  });
});

describe('changes from outside the field', () => {
  it('a cleared or reset value replaces the shown text', () => {
    const typed = typedShown(start, 'Indiranagar, weekends');
    const synced = syncShown(typed, 'Indiranagar, weekends');
    expect(syncShown(synced, '').shown).toBe('');
    expect(syncShown(synced, 'Koramangala').shown).toBe('Koramangala');
  });

  it('returns the same state when nothing changed, so no extra render', () => {
    expect(syncShown(start, 'Indiranagar')).toBe(start);
    expect(typedShown(start, 'Indiranagar')).toBe(start);
  });

  it('an uncontrolled field stays uncontrolled', () => {
    const none: ShownValue = { seen: undefined, shown: undefined };
    expect(syncShown(none, undefined)).toBe(none);
  });
});

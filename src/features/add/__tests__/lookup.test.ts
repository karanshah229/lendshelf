import {
  initialProgress,
  resetKnownPlan,
  runIsbnLookup,
  siteName,
  type LookupProgress,
} from '@/features/add/lookup';
import type { LookupBookResponse, LookupSource, ResolveBookResponse } from '@/lib/api';

jest.mock('@/lib/firebase', () => ({ callable: () => jest.fn() }));

const book: ResolveBookResponse = {
  workId: 'ol_OL1W',
  work: {
    category: 'book',
    source: 'openlibrary',
    title: 'The Hobbit',
    authors: ['J.R.R. Tolkien'],
    description: null,
    coverUrl: null,
    firstPublishYear: 1937,
    isCustom: false,
    createdBy: null,
  },
  edition: {
    isbn: '9780547928227',
    coverUrl: null,
    language: 'en',
    publisher: null,
    publishYear: null,
  },
} as ResolveBookResponse;

const suggestion = {
  title: 'Database Internals',
  authors: ['Alex Petrov'],
  publisher: 'Shroff',
  year: 2019,
  sources: [{ title: 'Bookswagon', url: 'https://www.bookswagon.com/x' }],
};

/** Answers per source; anything missing is notFound. Records the order of calls. */
function fakeLookup(
  answers: Partial<Record<LookupSource, LookupBookResponse | Error>>,
  plan?: LookupSource[]
) {
  const calls: LookupSource[] = [];
  const lookup = jest.fn(async ({ source }: { isbn: string; source: LookupSource }) => {
    calls.push(source);
    const a = answers[source];
    if (a instanceof Error) throw a;
    const res: LookupBookResponse = a ?? { status: 'notFound' };
    return source === 'library' && plan ? { ...res, plan } : res;
  });
  return { lookup, calls };
}

const statuses = (p: LookupProgress) => p.steps.map((s) => `${s.source}:${s.status}`);

beforeEach(resetKnownPlan);

describe('runIsbnLookup', () => {
  it('stops at the first source that has the book; later steps are not needed', async () => {
    const { lookup, calls } = fakeLookup({ openLibrary: { status: 'found', book } });
    const updates: LookupProgress[] = [];
    const p = await runIsbnLookup('9780547928227', { lookup }, (u) => updates.push(u));
    expect(calls).toEqual(['library', 'openLibrary']);
    expect(statuses(p)).toEqual(['library:missing', 'openLibrary:found', 'googleBooks:skipped']);
    expect(p.result).toMatchObject({
      kind: 'found',
      source: 'openLibrary',
      candidate: { title: 'The Hobbit' },
    });
    // Every step was shown as "checking" before its answer.
    expect(updates.some((u) => u.steps[1]?.status === 'checking')).toBe(true);
  });

  it('follows the plan the backend sends, web search included', async () => {
    const { lookup, calls } = fakeLookup({ web: { status: 'suggested', suggestion } }, [
      'openLibrary',
      'googleBooks',
      'web',
    ]);
    const p = await runIsbnLookup('9789352139071', { lookup }, () => undefined);
    expect(calls).toEqual(['library', 'openLibrary', 'googleBooks', 'web']);
    expect(p.result).toEqual({ kind: 'suggested', suggestion });
    // The next lookup starts with all four steps showing.
    expect(initialProgress(0).steps.map((s) => s.source)).toEqual([
      'library',
      'openLibrary',
      'googleBooks',
      'web',
    ]);
  });

  it('notFound when every source answers that it has nothing', async () => {
    const { lookup } = fakeLookup({});
    const p = await runIsbnLookup('9780000000002', { lookup }, () => undefined);
    expect(p.result).toEqual({ kind: 'notFound', limited: false });
    expect(statuses(p)).toEqual(['library:missing', 'openLibrary:missing', 'googleBooks:missing']);
  });

  it('a source that does not answer is skipped over, and named if nothing is found', async () => {
    const { lookup, calls } = fakeLookup({ openLibrary: { status: 'unavailable' } });
    const p = await runIsbnLookup('9780000000002', { lookup }, () => undefined);
    expect(calls).toEqual(['library', 'openLibrary', 'googleBooks']);
    expect(p.result).toMatchObject({
      kind: 'error',
      message: expect.stringContaining('Open Library didn’t answer'),
    });
  });

  it('a later source can still find it after one fails', async () => {
    const { lookup } = fakeLookup({
      openLibrary: { status: 'unavailable' },
      googleBooks: { status: 'found', book },
    });
    const p = await runIsbnLookup('9780000000002', { lookup }, () => undefined);
    expect(p.result?.kind).toBe('found');
  });

  it('used-up web searches end as notFound (limited), not as an error', async () => {
    const { lookup } = fakeLookup({ web: { status: 'unavailable', reason: 'limit' } }, [
      'openLibrary',
      'googleBooks',
      'web',
    ]);
    const p = await runIsbnLookup('9780000000002', { lookup }, () => undefined);
    expect(p.result).toEqual({ kind: 'notFound', limited: true });
  });

  it('a call that fails outright (no connection) ends the lookup', async () => {
    const { lookup, calls } = fakeLookup({ library: new Error('offline') });
    const p = await runIsbnLookup('9780000000002', { lookup }, () => undefined);
    expect(calls).toEqual(['library']);
    expect(p.result?.kind).toBe('error');
    expect(statuses(p)).toEqual(['library:failed', 'openLibrary:skipped', 'googleBooks:skipped']);
  });

  it('records when each step started, for the "taking longer" hints', async () => {
    let t = 1000;
    const { lookup } = fakeLookup({});
    const starts: number[] = [];
    await runIsbnLookup(
      '9780000000002',
      { lookup: async (r) => ((t += 500), lookup(r)), now: () => t },
      (u) => starts.push(u.stepStartedAt)
    );
    expect(new Set(starts)).toEqual(new Set([1000, 1500, 2000]));
  });
});

it('siteName', () => {
  expect(siteName('https://www.bookswagon.com/book/x')).toBe('bookswagon.com');
  expect(siteName('http://Amazon.in/dp/1')).toBe('amazon.in');
});

/**
 * "Remove Dune from your wishlist?" after adding a copy of a Book on my wishlist (UX-FLOWS E11
 * edge cases). Several books added at once get one prompt that names them all.
 */

/** A wishlist entry for a Book that was just added to my shelf. */
export interface WishlistMatch {
  workId: string;
  title: string;
}

/**
 * The wishlist entries matching the Books just added, in wishlist order, one per Book.
 * Hand-entered books that didn't exist before the add have no wishlist entry to match.
 */
export function wishlistMatches(
  addedWorkIds: readonly string[],
  wishlist: readonly { type: string; targetId: string; title: string }[]
): WishlistMatch[] {
  const added = new Set(addedWorkIds);
  const seen = new Set<string>();
  const out: WishlistMatch[] = [];
  for (const w of wishlist) {
    if (w.type !== 'wishlist' || !added.has(w.targetId) || seen.has(w.targetId)) continue;
    seen.add(w.targetId);
    out.push({ workId: w.targetId, title: w.title });
  }
  return out;
}

/** "Dune", "Dune and Sapiens", "Dune, Sapiens and Emma", "Dune, Sapiens and 2 more". */
export function listTitles(titles: readonly string[], max = 3): string {
  if (titles.length <= 1) return titles[0] ?? '';
  if (titles.length > max) {
    const shown = titles.slice(0, max - 1);
    return `${shown.join(', ')} and ${titles.length - shown.length} more`;
  }
  return `${titles.slice(0, -1).join(', ')} and ${titles[titles.length - 1]}`;
}

/** Wording for the prompt and the toast after "Remove". */
export function wishlistPromptCopy(matches: readonly WishlistMatch[]): {
  title: string;
  body: string;
  remove: string;
  keep: string;
  removed: string;
} {
  const [only] = matches;
  if (matches.length === 1 && only) {
    return {
      title: `Remove ${only.title} from your wishlist?`,
      body: 'You have your own copy now.',
      remove: 'Remove',
      keep: 'Keep on wishlist',
      removed: 'Removed from your wishlist',
    };
  }
  return {
    title: `Remove ${matches.length} books from your wishlist?`,
    body: `You have your own copies of ${listTitles(matches.map((m) => m.title))} now.`,
    remove: 'Remove',
    keep: 'Keep on wishlist',
    removed: `Removed ${matches.length} books from your wishlist`,
  };
}

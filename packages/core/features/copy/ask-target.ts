/** The copy someone is about to ask to borrow (the Ask sheet's input). */
export interface AskTarget {
  itemId: string;
  title: string;
  coverUrl: string | null;
  /** Name to show (my saved name for them). */
  ownerName: string;
  /** The WhatsApp text greets them by their profile name, never the saved name (F6). */
  ownerId: string;
  /** The Book, for the R14 warning (read from the copy when not given). */
  workId?: string;
}

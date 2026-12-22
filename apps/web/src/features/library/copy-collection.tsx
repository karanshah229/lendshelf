import { ownerStatus } from '@lendshelf/core/features/library/filter';
import type { Item, Shelf, WithId } from '@lendshelf/core/types/model';

import { CopyGridCard, CopyListRow } from './copy-card';
import type { LibraryView } from './library-params';

/** My copies as a cover grid or as rows; each copy's status follows its collection. */
export function CopyCollection({
  items,
  shelfById,
  view,
  showShelf,
}: {
  items: readonly WithId<Item>[];
  shelfById: ReadonlyMap<string, WithId<Shelf>>;
  view: LibraryView;
  /** Name the collection on each row (when several collections are mixed). */
  showShelf?: boolean;
}) {
  if (view === 'grid') {
    return (
      <ul className="grid grid-cols-3 gap-x-2 gap-y-3 sm:grid-cols-4 lg:grid-cols-6">
        {items.map((item) => (
          <li key={item.id}>
            <CopyGridCard
              item={item}
              status={ownerStatus(item, shelfById.get(item.shelfId)?.isPublic ?? true)}
            />
          </li>
        ))}
      </ul>
    );
  }
  return (
    <ul className="-mx-2 flex flex-col">
      {items.map((item) => {
        const shelf = shelfById.get(item.shelfId);
        return (
          <li key={item.id}>
            <CopyListRow
              item={item}
              status={ownerStatus(item, shelf?.isPublic ?? true)}
              shelfName={showShelf ? shelf?.name : undefined}
            />
          </li>
        );
      })}
    </ul>
  );
}

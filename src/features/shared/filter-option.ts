/** One chip in a list's filter bar. */
export interface FilterOption<K extends string> {
  key: K;
  label: string;
  count?: number;
}

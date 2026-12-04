// This browser's small memory (theme, language, last unit, what the bell showed). A browser that blocks storage gives nothing
// and keeps nothing; a page must still draw.
export const store = {
  get(key: string): string | null {
    try {
      return localStorage.getItem(key);
    } catch {
      return null;
    }
  },
  set(key: string, value: string): void {
    try {
      localStorage.setItem(key, value);
    } catch {
      // blocked or full: the choice lasts until the page closes
    }
  },
};

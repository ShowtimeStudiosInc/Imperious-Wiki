/**
 * How long NEW and UPDATED tags stay up, in days. Kept in its own file so pages can use it
 * in the visitor's browser too, which makes a tag go away on time even between builds.
 */
export const FRESH_DAYS = 2;
export const freshCutoff = (days = FRESH_DAYS) => new Date(Date.now() - days * 864e5).toISOString().slice(0, 10);

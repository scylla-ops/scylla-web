/**
 * The fade of what a new section brings, and of what comes after the skeletons of the loading
 * state: the content of the second sidebar, the rows of the rail and the crumbs of the top bar.
 */
export const SECTION_FADE_MS = 120;

/**
 * The steps of the labels of the rail when it opens (`--rail-step`, read by `SIDEBAR_FADE`). The
 * brand is step 0 and the main rows 1, 2, 3… from the top. The end rows start with the first
 * main row, and the footers (the user menu) after them.
 */
export const RAIL_END_STEP = 1;
export const RAIL_FOOTER_STEP = 2;

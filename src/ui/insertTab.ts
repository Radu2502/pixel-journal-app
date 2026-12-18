/**
 * Tab in her journal puts a tab in her journal.
 *
 * A real one, not spaces standing in for it. It is one byte in the file, and
 * Obsidian — which already reads this format — renders it as indentation, so a
 * list she indented on Tuesday is still indented when she opens the folder
 * years from now. Spaces would be a guess at how wide a tab is, made once, on
 * her behalf, and baked into every file.
 *
 * Nothing in `src/format/` knows about this, and nothing should: a tab is an
 * ordinary character in the body of the text. The moment it stops being one is
 * the moment the format has a rule nobody wrote down.
 *
 * Kept apart from the screen so the awkward half — what happens to a selection,
 * and where the caret lands — can be stated as values rather than poked at
 * through a textarea.
 */
export function insertTab(text: string, start: number, end: number): { text: string; caret: number } {
  // Over the selection, because a tab is a character and typing a character
  // over a selection replaces it. Anything else would make Tab the only key on
  // the keyboard that does not.
  return { text: text.slice(0, start) + '\t' + text.slice(end), caret: start + 1 }
}

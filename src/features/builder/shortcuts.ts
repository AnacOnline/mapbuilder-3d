/** Shortcuts that are not tied to a single tool definition. */
export const EXTRA_KEYBOARD_SHORTCUTS = [
  { keys: "Ctrl Z", label: "Undo last edit" },
  { keys: "Ctrl Shift Z / Ctrl Y", label: "Redo edit" },
  { keys: "Ctrl D", label: "Duplicate selection" },
  { keys: "Del", label: "Delete selection" },
  { keys: "Esc", label: "Deselect or leave create / paint tool" },
] as const;

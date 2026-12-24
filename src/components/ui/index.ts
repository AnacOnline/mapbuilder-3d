/**
 * Shared UI primitives — import from this barrel inside feature code so new
 * screens stay consistent and a component can be swapped in one place.
 */
export { Badge, type BadgeTone } from "./Badge";
export { Button, ButtonLink, type ButtonSize, type ButtonVariant } from "./Button";
export { ConfirmDialog } from "./ConfirmDialog";
export {
  Dialog,
  type DialogProps,
  type DialogSize,
  type DialogTone,
  type DialogVariant,
} from "./Dialog";
export { GitHubIcon } from "./GitHubIcon";
export { IconButton } from "./IconButton";
export { Logo } from "./Logo";
export { NumberField } from "./NumberField";
export {
  SegmentedControl,
  type SegmentedOption,
} from "./SegmentedControl";
export { ToggleSwitch } from "./ToggleSwitch";

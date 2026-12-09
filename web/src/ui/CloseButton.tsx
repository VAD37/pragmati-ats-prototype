import { Icon } from './Icon';

/** The one close control for every panel, dialog, drawer, preview and popover (DESIGN.md, "Close").
 * 36 px square (40 px under 768 px), an X drawn at 20 px, always the last control in the header's top-right corner.
 * Escape does the same; the owner of the panel wires Escape. */
export function CloseButton({ onClick, label, testId }: { onClick: () => void; label: string; testId?: string }) {
  return (
    <button type="button" className="closer" onClick={onClick} aria-label={label} title={label} data-testid={testId}>
      <Icon name="close" size={20} />
    </button>
  );
}

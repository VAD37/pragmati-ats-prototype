// Small inline line icons (16 px, 24x24 viewBox, stroke = the text colour). Drawn here; no icon package.
// `linkedin` is the one filled brand mark and the only coloured icon.

const PATHS = {
  plus: 'M12 5v14M5 12h14',
  check: 'M5 12.5l4.5 4.5L19 7.5',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  import: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  link: 'M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1',
  mail: 'M4 6h16v12H4zM4 7l8 6 8-6',
  phone: 'M6 3h4l2 5-2.5 1.5a11 11 0 0 0 5 5L16 12l5 2v4a2 2 0 0 1-2 2A16 16 0 0 1 4 5a2 2 0 0 1 2-2z',
  send: 'M21 3L10 14M21 3l-7 18-4-7-7-4z',
  star: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  'star-filled': 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  'star-off': 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9-5.2-2.8-5.2 2.8 1-5.9L3.5 9.7l5.9-.8zM4 4l16 16',
  download: 'M12 4v12M7 11l5 5 5-5M5 20h14',
  eye: 'M2 12s3.5-6.5 10-6.5S22 12 22 12s-3.5 6.5-10 6.5S2 12 2 12zM12 9.5a2.5 2.5 0 1 0 0 5 2.5 2.5 0 0 0 0-5z',
  files: 'M8 3h7l4 4v11H8zM15 3v4h4M5 7v14h11',
  close: 'M6 6l12 12M18 6L6 18',
} as const;

export type IconName = keyof typeof PATHS | 'linkedin';

export function Icon({ name }: { name: IconName }) {
  const common = { width: 16, height: 16, viewBox: '0 0 24 24', 'aria-hidden': true as const, focusable: 'false' as const, style: { flex: 'none' } };
  if (name === 'linkedin') {
    return (
      <svg {...common} fill="#0A66C2" stroke="none">
        <rect x="2" y="2" width="20" height="20" rx="4" />
        <path fill="#fff" d="M6.2 9.6h2.6V18H6.2zM7.5 5.9a1.5 1.5 0 1 1 0 3 1.5 1.5 0 0 1 0-3zM10.4 9.6h2.5v1.2c.4-.7 1.3-1.4 2.7-1.4 2.6 0 3.2 1.7 3.2 3.9V18h-2.6v-4.2c0-1-.1-2.1-1.4-2.1s-1.7 1-1.7 2.1V18h-2.7z" />
      </svg>
    );
  }
  return (
    <svg {...common} fill={name === 'star-filled' ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth={1.75} strokeLinecap="round" strokeLinejoin="round">
      <path d={PATHS[name]} />
    </svg>
  );
}

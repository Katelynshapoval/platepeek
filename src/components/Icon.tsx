// Every icon as one line drawing on a 24 by 24 grid.
const PATHS = {
  heart: 'M12 20 4.6 12.6a4.7 4.7 0 0 1 6.7-6.6l.7.7.7-.7a4.7 4.7 0 0 1 6.7 6.6Z',
  back: 'm14.5 5-7 7 7 7',
  next: 'm9.5 5 7 7-7 7',
  camera:
    'M4 8h3.2L9 5.5h6L16.8 8H20a1 1 0 0 1 1 1v9a1 1 0 0 1-1 1H4a1 1 0 0 1-1-1V9a1 1 0 0 1 1-1ZM15.4 13a3.4 3.4 0 1 1-6.8 0 3.400 3.400 0 0 1 6.8 0Z',
  check: 'm5 12.5 4.5 4.5L19 7.5',
  edit: 'm4 20 1-4.5L16 4.5a2 2 0 0 1 3 0l.5.5a2 2 0 0 1 0 3L8.5 19Z',
  plus: 'M12 5v14M5 12h14',
  settings:
    'M4 7h9.400M18.600 7H20M4 17h1.400M10.600 17H20M18.600 7a2.600 2.600 0 1 1-5.200 0 2.600 2.600 0 0 1 5.200 0ZM10.600 17a2.600 2.600 0 1 1-5.200 0 2.600 2.600 0 0 1 5.200 0Z',
  link: 'M13.5 5H19v5.5M19 5l-8.5 8.5M10 6H6a1 1 0 0 0-1 1v11a1 1 0 0 0 1 1h11a1 1 0 0 0 1-1v-4',
  search: 'M17.500 11a6.500 6.500 0 1 1-13 0 6.500 6.500 0 0 1 13 0ZM16 16l4.500 4.500',
  menus:
    'M6 3.500h12a1 1 0 0 1 1 1v16H6a1 1 0 0 1-1-1v-15a1 1 0 0 1 1-1ZM9 8.500h6M9 12.500h6M9 16.500h3',
} as const;

export type IconName = keyof typeof PATHS;

type Props = { name: IconName; filled?: boolean; className?: string };

// Takes the colour of the text around it. The button next to it carries the label.
export function Icon({ name, filled = false, className = 'size-6' }: Props) {
  return (
    <svg
      viewBox="0 0 24 24"
      className={`shrink-0 stroke-current stroke-2 ${filled ? 'fill-current' : 'fill-none'} ${className}`}
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={PATHS[name]} />
    </svg>
  );
}

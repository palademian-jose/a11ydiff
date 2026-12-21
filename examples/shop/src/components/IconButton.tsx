const PATHS: Record<string, string> = {
  search: 'M7 1a6 6 0 1 0 3.7 10.7L15 16',
  heart: 'M8 15 1 8a4 4 0 0 1 7-4 4 4 0 0 1 7 4z',
  trash: 'M2 4h12M6 4V2h4v2M4 4l1 11h6l1-11',
  plus: 'M8 2v12M2 8h12',
};

interface Props {
  icon: string;
  label?: string;
  onClick?: () => void;
}

export function IconButton({ icon, label, onClick }: Props) {
  return (
    <button type="button" className="icon-button" aria-label={label} onClick={onClick}>
      <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
        <path d={PATHS[icon]} fill="none" stroke="currentColor" strokeWidth="2" />
      </svg>
    </button>
  );
}

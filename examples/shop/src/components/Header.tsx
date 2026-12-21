import { IconButton } from './IconButton';

const LINKS = [
  ['catalog', 'Catalog'],
  ['cart', 'Cart'],
  ['checkout', 'Checkout'],
] as const;

export function Header({ current }: { current: string }) {
  return (
    <header className="header">
      <a className="brand" href="#catalog">
        Corner Shop
      </a>
      <nav className="nav" aria-label="Main">
        {LINKS.map(([id, label]) => (
          <a key={id} href={'#' + id} aria-current={current === id ? 'page' : undefined}>
            {label}
          </a>
        ))}
      </nav>
      <div className="tools">
        <IconButton icon="search" label="Search" />
        <IconButton icon="heart" />
        <span className="badge">3 items</span>
      </div>
    </header>
  );
}

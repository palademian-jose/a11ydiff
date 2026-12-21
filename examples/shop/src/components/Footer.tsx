export function Footer() {
  return (
    <footer className="footer">
      <section className="footer-column">
        <h2>Help</h2>
        <p>Orders ship within two days.</p>
        <a href="#returns">Returns</a>
      </section>
      <section className="footer-column">
        <h2>News</h2>
        <form className="signup">
          <input type="email" placeholder="Your email" />
          <button type="button" className="button">
            Sign up
          </button>
        </form>
      </section>
      <p className="legal">Corner Shop, demo data only</p>
    </footer>
  );
}

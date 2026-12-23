import { Link } from "react-router-dom";

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <span>© The Map Organization</span>
      <span aria-hidden="true">•</span>
      <Link to="/privacy">Privacy</Link>
      <span aria-hidden="true">•</span>
      <Link to="/terms">Terms</Link>
      <span aria-hidden="true">•</span>
      <a href="mailto:sponsors@themaporg.com?subject=Sponsor%20a%20Stop%20%E2%80%94%20Stay%20In%20Your%20Lane">
        Sponsor a Stop
      </a>
    </footer>
  );
}

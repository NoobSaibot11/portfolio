import { profile } from "@/content";
import { ThemeToggle } from "./ThemeToggle";
import styles from "./Header.module.css";

const navItems = [
  { href: "#experience", label: "Experience" },
  { href: "#work", label: "Projects" },
  { href: "#toolkit", label: "Toolkit" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

export function Header() {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <a href="#top" className={styles.wordmark}>
          {profile.shortName}
          <span className={styles.wordmarkDot} aria-hidden="true">
            .
          </span>
        </a>
        <nav className={styles.nav} aria-label="Sections">
          {navItems.map((item) => (
            <a key={item.href} href={item.href}>
              {item.label}
            </a>
          ))}
        </nav>
        <ThemeToggle />
      </div>
      {/* Reading progress, driven by the page scroll in CSS */}
      <span className={styles.progress} aria-hidden="true" />
    </header>
  );
}

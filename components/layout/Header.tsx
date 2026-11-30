import { profile } from "@/content";
import styles from "./Header.module.css";

const navItems = [
  { href: "#experience", label: "Experience" },
  { href: "#work", label: "Projects" },
  { href: "#toolkit", label: "Toolkit" },
  { href: "#about", label: "About" },
  { href: "#contact", label: "Contact" },
];

/** Initials from the full name, e.g. "Majahar Kazi" → "MK". */
const initials = profile.name
  .split(" ")
  .map((part) => part[0])
  .join("")
  .slice(0, 2)
  .toUpperCase();

export function Header() {
  return (
    <header className={styles.header}>
      <div className={`container ${styles.inner}`}>
        <a href="#top" className={styles.brand} aria-label={`${profile.name}, back to top`}>
          <span className={styles.mark} aria-hidden="true">
            {initials}
          </span>
          <span className={styles.name}>{profile.name}</span>
        </a>
        <nav className={styles.nav} aria-label="Sections">
          {navItems.map((item, i) => (
            <a key={item.href} href={item.href}>
              <span className={styles.num} aria-hidden="true">
                0{i + 1}
              </span>
              {item.label}
            </a>
          ))}
        </nav>
      </div>
      {/* Reading progress, driven by the page scroll in CSS */}
      <span className={styles.progress} aria-hidden="true" />
    </header>
  );
}

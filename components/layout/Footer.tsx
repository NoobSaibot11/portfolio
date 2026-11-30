import { profile } from "@/content";
import styles from "./Footer.module.css";

export function Footer() {
  return (
    <footer className={styles.footer}>
      <div className={`container ${styles.inner}`}>
        <span>
          © {new Date().getFullYear()} {profile.name}
        </span>
        <span>Built with Next.js &amp; Three.js · End of transmission</span>
      </div>
    </footer>
  );
}

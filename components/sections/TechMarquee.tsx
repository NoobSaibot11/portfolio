import { skills } from "@/content";
import styles from "./TechMarquee.module.css";

/** A band of technologies that scrolls sideways under the hero. Pauses on hover. */
export function TechMarquee() {
  const items = Array.from(new Set(skills.flatMap((group) => group.items)));

  return (
    <div className={styles.band} role="region" aria-label="Technologies I work with">
      <div className={styles.track}>
        {[0, 1].map((copy) => (
          // The second copy makes the loop seamless; it's hidden from screen readers.
          <ul key={copy} className={styles.list} aria-hidden={copy === 1 ? true : undefined}>
            {items.map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        ))}
      </div>
    </div>
  );
}

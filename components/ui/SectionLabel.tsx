import { ScrambleText } from "@/components/effects/ScrambleText";
import styles from "./SectionLabel.module.css";

/** Small "02 / Selected projects" label that decodes itself when it scrolls into view. */
export function SectionLabel({ index, text }: { index: string; text: string }) {
  return (
    <p className={styles.label}>
      <span className={styles.index}>{index}</span>
      <span className={styles.rule} aria-hidden="true" />
      <ScrambleText text={text.toUpperCase()} />
    </p>
  );
}

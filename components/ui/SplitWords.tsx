import styles from "./SplitWords.module.css";

type Props = {
  text: string;
  /** How many words at the end get the gradient italic accent. */
  accent?: number;
  /** Animate when the intro finishes (hero) instead of when scrolled into view. */
  immediate?: boolean;
  /** Extra delay before the first word, in ms. */
  delay?: number;
};

/**
 * Heading text whose words rise one after another from behind a mask.
 * Screen readers get the plain sentence. Use inside an h1/h2.
 */
export function SplitWords({ text, accent = 0, immediate = false, delay = 0 }: Props) {
  const words = text.split(" ");
  return (
    <span
      className={styles.split}
      data-reveal={immediate ? undefined : ""}
      data-immediate={immediate ? "" : undefined}
      style={{ "--delay": `${delay}ms` } as React.CSSProperties}
    >
      <span className="sr-only">{text}</span>
      {words.map((word, i) => (
        <span key={`${word}-${i}`} aria-hidden="true">
          <span className={styles.mask}>
            <span
              className={`${styles.word} ${i >= words.length - accent ? styles.accent : ""}`}
              style={{ "--i": i } as React.CSSProperties}
            >
              {word}
            </span>
          </span>{" "}
        </span>
      ))}
    </span>
  );
}

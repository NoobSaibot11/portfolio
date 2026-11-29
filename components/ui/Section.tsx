import styles from "./Section.module.css";

type Props = {
  id: string;
  /** Small number shown above the heading, e.g. "01". */
  index?: string;
  title: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
};

/** A page section with a numbered serif heading and an optional one-line description. */
export function Section({ id, index, title, description, className, children }: Props) {
  const titleId = `${id}-title`;
  return (
    <section id={id} className={`container ${styles.section} ${className ?? ""}`} aria-labelledby={titleId}>
      <div className={styles.head} data-reveal>
        <div>
          {index && (
            <p className={styles.index} aria-hidden="true">
              {index} <span>/ {title}</span>
            </p>
          )}
          <h2 id={titleId}>{title}</h2>
        </div>
        {description && <p className={styles.description}>{description}</p>}
      </div>
      {children}
    </section>
  );
}

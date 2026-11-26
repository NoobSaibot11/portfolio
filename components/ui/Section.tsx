import styles from "./Section.module.css";

type Props = {
  id: string;
  title: string;
  description?: string;
  className?: string;
  children: React.ReactNode;
};

/** A page section with a divider, a large serif heading and an optional one-line description. */
export function Section({ id, title, description, className, children }: Props) {
  const titleId = `${id}-title`;
  return (
    <section id={id} className={`container ${styles.section} ${className ?? ""}`} aria-labelledby={titleId}>
      <div className={styles.head}>
        <h2 id={titleId}>{title}</h2>
        {description && <p>{description}</p>}
      </div>
      {children}
    </section>
  );
}

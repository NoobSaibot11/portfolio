import styles from "./Card.module.css";

type Props = {
  as?: "div" | "article" | "li";
  className?: string;
  children: React.ReactNode;
  /** Fade/rise in when scrolled into view (default on). */
  reveal?: boolean;
};

/** Bordered surface with a glow and a lit border that follow the cursor. */
export function Card({ as: Tag = "div", className, children, reveal = true }: Props) {
  return (
    <Tag className={`${styles.card} ${className ?? ""}`} data-spotlight data-reveal={reveal ? "" : undefined}>
      {children}
    </Tag>
  );
}

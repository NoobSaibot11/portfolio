import styles from "./ChipList.module.css";

type Props = {
  items: string[];
  label?: string;
};

/** Row of small monospace tags, e.g. a project's tech stack. */
export function ChipList({ items, label = "Tech stack" }: Props) {
  return (
    <ul className={styles.chips} aria-label={label}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

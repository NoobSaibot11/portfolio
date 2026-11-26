import styles from "./BulletList.module.css";

/** List of achievement bullets with a short accent dash. */
export function BulletList({ items }: { items: string[] }) {
  return (
    <ul className={styles.list}>
      {items.map((item) => (
        <li key={item}>{item}</li>
      ))}
    </ul>
  );
}

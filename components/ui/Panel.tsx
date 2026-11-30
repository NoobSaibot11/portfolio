import styles from "./Panel.module.css";

type Props = {
  as?: "div" | "article" | "section" | "li";
  className?: string;
  children: React.ReactNode;
  /** Extra attributes, e.g. data-focus for experience cards. */
  data?: Record<`data-${string}`, string>;
};

/** Frosted-glass card that stays readable over the 3D scene; fades up into view. */
export function Panel({ as: Tag = "div", className, children, data }: Props) {
  return (
    <Tag className={`${styles.panel} ${className ?? ""}`} data-reveal="" {...data}>
      {children}
    </Tag>
  );
}

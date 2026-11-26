import { ArrowIcon } from "./ArrowIcon";
import styles from "./LinkButton.module.css";

type Props = {
  href: string;
  children: React.ReactNode;
  variant?: "primary" | "secondary";
};

/** Pill-shaped link. External (http) links open in a new tab and get an arrow. */
export function LinkButton({ href, children, variant = "secondary" }: Props) {
  const external = href.startsWith("http");
  return (
    <a
      className={`${styles.button} ${variant === "primary" ? styles.primary : ""}`}
      href={href}
      target={external ? "_blank" : undefined}
      rel={external ? "noreferrer" : undefined}
    >
      {children}
      {(external || href.startsWith("mailto:") || href.startsWith("tel:")) && <ArrowIcon />}
    </a>
  );
}

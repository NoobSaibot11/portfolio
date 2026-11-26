import { profile } from "@/content";
import { LinkButton } from "@/components/ui/LinkButton";
import styles from "./Hero.module.css";

/** Splits the headline so its last two words can be set in the accent italic. */
function splitHeadline(text: string) {
  const words = text.split(" ");
  return { start: words.slice(0, -2).join(" "), end: words.slice(-2).join(" ") };
}

export function Hero() {
  const { start, end } = splitHeadline(profile.headline);
  const { links } = profile;

  return (
    <section id="top" className={`container ${styles.hero}`}>
      <p className={styles.eyebrow}>
        {profile.role}
        {profile.location && <> · {profile.location}</>}
      </p>
      <h1 className={styles.title}>
        {start} <em>{end}</em>
      </h1>
      <p className={styles.lede}>{profile.intro}</p>
      <div className={styles.actions}>
        <LinkButton href="#work" variant="primary">
          See selected work
        </LinkButton>
        {links.linkedin && <LinkButton href={links.linkedin}>LinkedIn</LinkButton>}
        {links.github && <LinkButton href={links.github}>GitHub</LinkButton>}
      </div>
    </section>
  );
}

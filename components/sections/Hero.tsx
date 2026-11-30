import { profile } from "@/content";
import { LinkButton } from "@/components/ui/LinkButton";
import { SplitWords } from "@/components/ui/SplitWords";
import { Magnetic } from "@/components/effects/Magnetic";
import styles from "./Hero.module.css";

/** Station 1 (the black hole). Copy on the left; the 3D core sits on the right. */
export function Hero() {
  const { links } = profile;

  return (
    <section id="top" className={styles.hero} data-station="core" aria-labelledby="hero-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.copy}>
          {profile.availability && (
            <p className={`${styles.status} ${styles.intro}`} style={{ "--d": "0ms" } as React.CSSProperties}>
              <span className={styles.dot} aria-hidden="true" />
              {profile.availability}
            </p>
          )}
          <p className={`${styles.eyebrow} ${styles.intro}`} style={{ "--d": "120ms" } as React.CSSProperties}>
            {profile.role} · {profile.location}
          </p>
          <h1 id="hero-title" className={styles.title}>
            <SplitWords text={profile.headline} accent={2} immediate delay={250} />
          </h1>
          <p className={`${styles.lede} ${styles.intro}`} style={{ "--d": "700ms" } as React.CSSProperties}>
            {profile.intro}
          </p>
          <div className={`${styles.actions} ${styles.intro}`} style={{ "--d": "850ms" } as React.CSSProperties}>
            <Magnetic>
              <LinkButton href="#experience" variant="primary">
                Begin the journey
              </LinkButton>
            </Magnetic>
            {links.linkedin && (
              <Magnetic>
                <LinkButton href={links.linkedin}>LinkedIn</LinkButton>
              </Magnetic>
            )}
            {links.github && (
              <Magnetic>
                <LinkButton href={links.github}>GitHub</LinkButton>
              </Magnetic>
            )}
          </div>
        </div>
      </div>

      <a href="#experience" className={`${styles.cue} ${styles.intro}`} style={{ "--d": "1200ms" } as React.CSSProperties}>
        <span>Scroll to fly</span>
        <span className={styles.cueLine} aria-hidden="true" />
      </a>
    </section>
  );
}

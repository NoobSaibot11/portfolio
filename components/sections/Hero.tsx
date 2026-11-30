import { profile, stackDiagram } from "@/content";
import { LinkButton } from "@/components/ui/LinkButton";
import { StackCanvas } from "@/components/three/StackCanvas";
import { InteractiveGrid } from "@/components/effects/InteractiveGrid";
import styles from "./Hero.module.css";

/** How many words at the end of the headline get the gradient italic treatment. */
const ACCENT_WORDS = 2;

export function Hero() {
  const { links } = profile;
  const words = profile.headline.split(" ");

  return (
    <section id="top" className={styles.hero} data-grid-host>
      {/* Background: two slow color glows under a grid that reacts to the mouse */}
      <div className={styles.backdrop} aria-hidden="true">
        <div className={`${styles.glow} ${styles.glowA}`} />
        <div className={`${styles.glow} ${styles.glowB}`} />
        <InteractiveGrid cell={56} focus={[0.72, 0.4]} />
      </div>

      <div className={`container ${styles.inner}`}>
        <div className={styles.copy}>
          {profile.availability && (
            <p className={`${styles.status} ${styles.fadeUp}`}>
              <span className={styles.dot} aria-hidden="true" />
              {profile.availability}
            </p>
          )}

          <p className={`${styles.eyebrow} ${styles.fadeUp}`}>
            {profile.role}
            {profile.location && <> · {profile.location}</>}
          </p>

          {/* Each word slides up from behind a mask; screen readers get the plain sentence. */}
          <h1 className={styles.title} aria-label={profile.headline}>
            {words.map((word, i) => (
              <span key={`${word}-${i}`} aria-hidden="true">
                <span className={styles.mask}>
                  <span
                    className={`${styles.word} ${i >= words.length - ACCENT_WORDS ? styles.accent : ""}`}
                    style={{ "--i": i } as React.CSSProperties}
                  >
                    {word}
                  </span>
                </span>{" "}
              </span>
            ))}
          </h1>

          <p className={`${styles.lede} ${styles.fadeUp}`}>{profile.intro}</p>

          <div className={`${styles.actions} ${styles.fadeUp}`}>
            <LinkButton href="#work" variant="primary">
              See selected work
            </LinkButton>
            {links.linkedin && <LinkButton href={links.linkedin}>LinkedIn</LinkButton>}
            {links.github && <LinkButton href={links.github}>GitHub</LinkButton>}
          </div>
        </div>

        <div className={styles.visual} data-grid-ignore>
          <StackCanvas diagram={stackDiagram} />
        </div>
      </div>
    </section>
  );
}

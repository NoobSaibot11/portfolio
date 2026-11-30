import { education, highlights, profile } from "@/content";
import { Panel } from "@/components/ui/Panel";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SplitWords } from "@/components/ui/SplitWords";
import { CountUp } from "@/components/effects/CountUp";
import styles from "./About.module.css";

/** Station 6 (the galaxy). Bio, education and headline numbers on the right; the galaxy on the left. */
export function About() {
  return (
    <section id="about" className={styles.section} data-station="galaxy" aria-labelledby="about-title">
      <div className="container">
        <div className={styles.column}>
          <SectionLabel index="04" text="About" />
          <h2 id="about-title" className={styles.title}>
            <SplitWords text="The short version" accent={1} />
          </h2>

          <div className={styles.bento}>
            <Panel className={styles.wide}>
              <h3 className={styles.label}>Who I am</h3>
              {profile.about.map((para) => (
                <p key={para} className={styles.bio}>
                  {para}
                </p>
              ))}
            </Panel>

            {highlights.map((h) => (
              <Panel key={h.label} className={styles.stat}>
                <p className={styles.value}>
                  <CountUp value={h.value} decimals={h.decimals} prefix={h.prefix} suffix={h.suffix} />
                </p>
                <p className={styles.statLabel}>{h.label}</p>
                <p className={styles.statDetail}>{h.detail}</p>
              </Panel>
            ))}

            <Panel className={`${styles.wide} ${styles.edu}`}>
              <h3 className={styles.label}>Education</h3>
              {education.map((e) => (
                <div key={e.degree} className={styles.eduRow}>
                  <div>
                    <p className={styles.degree}>{e.degree}</p>
                    <p className={styles.school}>
                      {e.school}, {e.location} · {e.year}
                    </p>
                  </div>
                  <p className={styles.grade}>{e.detail}</p>
                </div>
              ))}
            </Panel>
          </div>
        </div>
      </div>
    </section>
  );
}

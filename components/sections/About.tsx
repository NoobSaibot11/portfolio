import { education, highlights, profile } from "@/content";
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { CountUp } from "@/components/effects/CountUp";
import styles from "./About.module.css";

export function About() {
  return (
    <Section id="about" index="04" title="About" description="The short version, and the numbers.">
      <div className={styles.bento}>
        <Card className={`${styles.bio} ${styles.span3}`}>
          <h3 className={styles.label}>Who I am</h3>
          {profile.about.map((para) => (
            <p key={para}>{para}</p>
          ))}
        </Card>

        <Card className={styles.education}>
          <h3 className={styles.label}>Education</h3>
          {education.map((e) => (
            <div key={e.degree}>
              <p className={styles.degree}>{e.degree}</p>
              <p className={styles.school}>
                {e.school}, {e.location}
              </p>
              <p className={styles.eduMeta}>{e.year}</p>
              <p className={styles.grade}>{e.detail}</p>
            </div>
          ))}
        </Card>

        {highlights.map((h) => (
          <Card key={h.label} className={styles.stat}>
            <p className={styles.statValue}>
              <CountUp value={h.value} decimals={h.decimals} prefix={h.prefix} suffix={h.suffix} />
            </p>
            <p className={styles.statLabel}>{h.label}</p>
            <p className={styles.statDetail}>{h.detail}</p>
          </Card>
        ))}
      </div>
    </Section>
  );
}

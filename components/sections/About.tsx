import { education, highlights, profile, skills } from "@/content";
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { ChipList } from "@/components/ui/ChipList";
import { CountUp } from "@/components/effects/CountUp";
import styles from "./About.module.css";

/** Skill groups with more items get a double-width tile in the bento grid. */
const WIDE_SKILL_GROUP = 6;

export function About() {
  return (
    <Section id="about" index="03" title="About" description="The short version, the numbers, and the tools.">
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

        {skills.map((g) => (
          <Card key={g.group} className={g.items.length > WIDE_SKILL_GROUP ? styles.span2 : undefined}>
            <h3 className={styles.label}>{g.group}</h3>
            <ChipList items={g.items} label={g.group} />
          </Card>
        ))}
      </div>
    </Section>
  );
}

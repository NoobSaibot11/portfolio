import { education, profile, skills } from "@/content";
import { Section } from "@/components/ui/Section";
import styles from "./About.module.css";

export function About() {
  return (
    <Section id="about" title="About">
      <div className={styles.grid}>
        <div>
          <div className={styles.bio}>
            {profile.about.map((para) => (
              <p key={para}>{para}</p>
            ))}
          </div>

          <div className={styles.education}>
            <h3 className={styles.label}>Education</h3>
            {education.map((e) => (
              <div key={e.degree}>
                <p className={styles.degree}>{e.degree}</p>
                <p className={styles.school}>
                  {e.school}, {e.location}
                </p>
                <p className={styles.eduMeta}>
                  {e.year} · {e.detail}
                </p>
              </div>
            ))}
          </div>
        </div>

        <div className={styles.skills}>
          {skills.map((g) => (
            <div key={g.group}>
              <h3 className={styles.label}>{g.group}</h3>
              <ul className={styles.skillList}>
                {g.items.map((s) => (
                  <li key={s}>{s}</li>
                ))}
              </ul>
            </div>
          ))}
        </div>
      </div>
    </Section>
  );
}

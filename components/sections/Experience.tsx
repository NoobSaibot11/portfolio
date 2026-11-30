import { experience, leadership } from "@/content";
import { Panel } from "@/components/ui/Panel";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SplitWords } from "@/components/ui/SplitWords";
import { BulletList } from "@/components/ui/BulletList";
import { ChipList } from "@/components/ui/ChipList";
import styles from "./Experience.module.css";

/** Matches the planet colours in components/space/stations/orbits.ts. */
const PLANET_COLORS = ["var(--accent-3)", "var(--accent-2)", "var(--warm)"];

/**
 * Station 2 (the star system). Copy on the right; each project card lights up its
 * planet (data-focus) while it's in the middle of the screen.
 */
export function Experience() {
  return (
    <section id="experience" className={styles.section} data-station="orbit" aria-labelledby="experience-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.column}>
          <SectionLabel index="01" text="Experience" />
          <h2 id="experience-title" className={styles.title}>
            <SplitWords text="Where I ship production code" accent={2} />
          </h2>
          <p className={styles.intro} data-reveal>
            Apps for a US smart-energy client, from React Native screens down to gRPC services. Each project
            below is a planet in this system.
          </p>

          {experience.map((job) => (
            <div key={job.company} className={styles.job}>
              <div className={styles.company} data-reveal>
                <p className={styles.period}>{job.period}</p>
                <h3>{job.company}</h3>
                <p className={styles.role}>
                  {job.role} · {job.location}
                </p>
              </div>

              {job.projects.map((p, i) => (
                <Panel as="article" key={p.name} className={styles.entry} data={{ "data-focus": String(i) }}>
                  <p className={styles.planet}>
                    <span
                      style={{ background: PLANET_COLORS[i % PLANET_COLORS.length], color: PLANET_COLORS[i % PLANET_COLORS.length] }}
                      aria-hidden="true"
                    />
                    Planet {String(i + 1).padStart(2, "0")}
                  </p>
                  <h4>{p.name}</h4>
                  <p className={styles.context}>{p.context}</p>
                  <BulletList items={p.bullets} />
                  <ChipList items={p.stack} />
                </Panel>
              ))}
            </div>
          ))}

          <h3 className={styles.subhead} data-reveal>
            Mentoring &amp; leadership
          </h3>
          <div className={styles.lead}>
            {leadership.map((l) => (
              <Panel as="article" key={l.title}>
                <h4>{l.title}</h4>
                <p className={styles.text}>{l.text}</p>
              </Panel>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
}

import { experience, leadership } from "@/content";
import { Section } from "@/components/ui/Section";
import { Card } from "@/components/ui/Card";
import { BulletList } from "@/components/ui/BulletList";
import { ChipList } from "@/components/ui/ChipList";
import styles from "./Experience.module.css";

/** Left column (period, company, role) on a timeline, next to a column of cards. */
function TimelineRow({ meta, children, wide }: { meta: React.ReactNode; children: React.ReactNode; wide?: boolean }) {
  return (
    <div className={styles.row}>
      <div className={styles.meta}>
        <span className={styles.node} aria-hidden="true" />
        {meta}
      </div>
      <div className={`${styles.entries} ${wide ? styles.entriesGrid : ""}`}>{children}</div>
    </div>
  );
}

export function Experience() {
  return (
    <Section
      id="experience"
      index="01"
      title="Experience"
      description="Shipping production apps for a US smart-energy client, from React Native screens down to gRPC services."
    >
      <div className={styles.timeline}>
        {experience.map((job) => (
          <TimelineRow
            key={job.company}
            meta={
              <>
                <p className={styles.period}>{job.period}</p>
                <h3>{job.company}</h3>
                <p className={styles.role}>
                  {job.role} · {job.location}
                </p>
              </>
            }
          >
            {job.projects.map((p) => (
              <Card as="article" key={p.name} className={styles.entry}>
                <h4>{p.name}</h4>
                <p className={styles.context}>{p.context}</p>
                <BulletList items={p.bullets} />
                <ChipList items={p.stack} />
              </Card>
            ))}
          </TimelineRow>
        ))}

        <TimelineRow
          wide
          meta={
            <>
              <p className={styles.period}>Alongside</p>
              <h3>Mentoring &amp; leadership</h3>
            </>
          }
        >
          {leadership.map((l) => (
            <Card as="article" key={l.title} className={styles.entry}>
              <h4>{l.title}</h4>
              <p className={styles.text}>{l.text}</p>
            </Card>
          ))}
        </TimelineRow>
      </div>
    </Section>
  );
}

import { experience, leadership } from "@/content";
import { Section } from "@/components/ui/Section";
import { BulletList } from "@/components/ui/BulletList";
import { ChipList } from "@/components/ui/ChipList";
import styles from "./Experience.module.css";

/** Left column (period, company, role) next to a right column of entries. */
function TimelineRow({ meta, children }: { meta: React.ReactNode; children: React.ReactNode }) {
  return (
    <div className={styles.row}>
      <div className={styles.meta}>{meta}</div>
      <div className={styles.entries}>{children}</div>
    </div>
  );
}

export function Experience() {
  return (
    <Section
      id="experience"
      title="Experience"
      description="Shipping production apps for a US smart-energy client, from React Native screens down to gRPC services."
    >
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
            <article key={p.name} className={styles.entry}>
              <h4>{p.name}</h4>
              <p className={styles.context}>{p.context}</p>
              <BulletList items={p.bullets} />
              <ChipList items={p.stack} />
            </article>
          ))}
        </TimelineRow>
      ))}

      <TimelineRow
        meta={
          <>
            <p className={styles.period}>Alongside</p>
            <h3>Mentoring &amp; leadership</h3>
          </>
        }
      >
        {leadership.map((l) => (
          <article key={l.title} className={styles.entry}>
            <h4>{l.title}</h4>
            <p className={styles.text}>{l.text}</p>
          </article>
        ))}
      </TimelineRow>
    </Section>
  );
}

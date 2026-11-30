import { skills } from "@/content";
import { Panel } from "@/components/ui/Panel";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SplitWords } from "@/components/ui/SplitWords";
import { ChipList } from "@/components/ui/ChipList";
import styles from "./Toolkit.module.css";

/**
 * Station 5 (the constellation). Each skill group is a step (data-morph-step); as one
 * reaches the middle of the screen the stars on the right re-form into its shape.
 */
export function Toolkit() {
  const total = String(skills.length).padStart(2, "0");

  return (
    <section id="toolkit" className={styles.section} data-station="toolkit" aria-labelledby="toolkit-title">
      <div className={`container ${styles.inner}`}>
        <div className={styles.column}>
          <SectionLabel index="03" text="Toolkit" />
          <h2 id="toolkit-title" className={styles.title}>
            <SplitWords text="The tools behind the work" accent={2} />
          </h2>
          <p className={styles.intro} data-reveal>
            What I work across, from the database up. Scroll and watch the stars rebuild themselves.
          </p>

          <ol className={styles.steps}>
            {skills.map((g, i) => (
              <li key={g.group} className={styles.step} data-morph-step="" data-morph-name={g.group}>
                <Panel>
                  <p className={styles.index}>
                    {String(i + 1).padStart(2, "0")} <span>/ {total}</span>
                  </p>
                  <h3>{g.group}</h3>
                  <p className={styles.blurb}>{g.blurb}</p>
                  <ChipList items={g.items} label={g.group} />
                </Panel>
              </li>
            ))}
          </ol>
        </div>
      </div>

      {/* Names the shape on screen; kept pinned to the bottom while the section scrolls */}
      <div className={styles.captionWrap} aria-hidden="true">
        <p className={styles.caption} data-morph-caption="">
          01 / {total} {skills[0]?.group}
        </p>
      </div>
    </section>
  );
}

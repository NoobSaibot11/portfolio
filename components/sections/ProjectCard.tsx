import type { Project } from "@/content";
import type { StationId } from "@/components/space/journey";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { BulletList } from "@/components/ui/BulletList";
import { ChipList } from "@/components/ui/ChipList";
import { Panel } from "@/components/ui/Panel";
import { TiltCard } from "@/components/effects/TiltCard";
import styles from "./ProjectCard.module.css";

/** Demo video (with the thumbnail as its poster), or just the image if there's no video. */
function ProjectMedia({ project }: { project: Project }) {
  if (project.video) {
    return (
      <video
        src={project.video}
        poster={project.image}
        controls
        playsInline
        preload="none"
        width={1280}
        height={720}
        aria-label={`${project.title} demo video`}
      />
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={project.image} alt={project.imageAlt} width={1280} height={720} loading="lazy" />;
}

type Props = {
  project: Project;
  index: number;
  /** The 3D world the camera visits while this project is on screen. */
  station: StationId;
  /** Which side the text sits on; the 3D world shows on the other. */
  side: "left" | "right";
};

export function ProjectCard({ project, index, station, side }: Props) {
  return (
    <article className={styles.project} data-station={station} aria-labelledby={`${project.slug}-title`}>
      <div className="container">
        <div className={`${styles.column} ${side === "right" ? styles.right : ""}`}>
          <p className={styles.number} aria-hidden="true" data-reveal>
            {String(index + 1).padStart(2, "0")}
          </p>
          <h3 id={`${project.slug}-title`} className={styles.title} data-reveal>
            {project.title}
          </h3>
          <p className={styles.tagline} data-reveal>
            {project.tagline}
          </p>

          <Panel>
            <p className={styles.summary}>{project.summary}</p>
            <dl className={styles.metrics}>
              {project.metrics.map((m) => (
                <div key={m.label}>
                  <dt>{m.label}</dt>
                  <dd>{m.value}</dd>
                </div>
              ))}
            </dl>
          </Panel>

          <div className={styles.media} data-reveal>
            <TiltCard>
              <div className={styles.frame}>
                <ProjectMedia project={project} />
              </div>
            </TiltCard>
          </div>

          <Panel>
            <BulletList items={project.highlights} />
            <div className={styles.chips}>
              <ChipList items={project.stack} />
            </div>
            <a className={styles.repo} href={project.repo} target="_blank" rel="noreferrer">
              View source on GitHub <ArrowIcon />
            </a>
          </Panel>
        </div>
      </div>
    </article>
  );
}

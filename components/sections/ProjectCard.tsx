import type { Project } from "@/content";
import { ArrowIcon } from "@/components/ui/ArrowIcon";
import { BulletList } from "@/components/ui/BulletList";
import { ChipList } from "@/components/ui/ChipList";
import { TiltCard } from "@/components/effects/TiltCard";
import styles from "./ProjectCard.module.css";

/** Demo video (with the thumbnail as its poster), or just the image if there's no video. */
function ProjectMedia({ project, eager }: { project: Project; eager: boolean }) {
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
  return <img src={project.image} alt={project.imageAlt} width={1280} height={720} loading={eager ? "eager" : "lazy"} />;
}

type Props = {
  project: Project;
  index: number;
};

export function ProjectCard({ project, index }: Props) {
  const number = String(index + 1).padStart(2, "0");

  return (
    <article className={styles.card}>
      <div className={styles.mediaCol} data-reveal>
        <TiltCard>
          <div className={styles.media}>
            <ProjectMedia project={project} eager={index === 0} />
          </div>
          {/* Floats above the tilting media for a bit of depth */}
          <span className={styles.badge} aria-hidden="true">
            {project.video ? "▶ Demo video" : "Preview"}
          </span>
        </TiltCard>
      </div>

      <div className={styles.body} data-reveal>
        <p className={styles.index} aria-hidden="true">
          {number}
        </p>
        <h3>{project.title}</h3>
        <p className={styles.tagline}>{project.tagline}</p>
        <p className={styles.summary}>{project.summary}</p>

        <dl className={styles.metrics}>
          {project.metrics.map((m) => (
            <div key={m.label} data-spotlight>
              <dt>{m.label}</dt>
              <dd>{m.value}</dd>
            </div>
          ))}
        </dl>

        <BulletList items={project.highlights} />
        <ChipList items={project.stack} />

        <a className={styles.repo} href={project.repo} target="_blank" rel="noreferrer">
          View source on GitHub <ArrowIcon />
        </a>
      </div>
    </article>
  );
}

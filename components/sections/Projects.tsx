import { projects } from "@/content";
import type { StationId } from "@/components/space/journey";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SplitWords } from "@/components/ui/SplitWords";
import { ProjectCard } from "./ProjectCard";
import styles from "./Projects.module.css";

/** Which 3D world each project flies to, and which side its text sits on. */
const STOPS: Array<{ station: StationId; side: "left" | "right" }> = [
  { station: "docs", side: "left" },
  { station: "stock", side: "right" },
];

export function Projects() {
  return (
    <section id="work" className={styles.section} aria-labelledby="work-title">
      <div className={`container ${styles.head}`}>
        <SectionLabel index="02" text="Selected projects" />
        <h2 id="work-title" className={styles.title}>
          <SplitWords text="Two worlds, one hard guarantee each" accent={3} />
        </h2>
      </div>
      {projects.map((project, i) => (
        <ProjectCard
          key={project.slug}
          project={project}
          index={i}
          station={STOPS[i % STOPS.length].station}
          side={STOPS[i % STOPS.length].side}
        />
      ))}
    </section>
  );
}

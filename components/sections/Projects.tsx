import { projects } from "@/content";
import { Section } from "@/components/ui/Section";
import { ProjectCard } from "./ProjectCard";
import styles from "./Projects.module.css";

export function Projects() {
  return (
    <Section
      id="work"
      index="02"
      title="Selected projects"
      description="Two systems, each built around one hard guarantee — and the tests that prove it."
    >
      <div className={styles.list}>
        {projects.map((project, i) => (
          <ProjectCard key={project.slug} project={project} index={i} />
        ))}
      </div>
    </Section>
  );
}

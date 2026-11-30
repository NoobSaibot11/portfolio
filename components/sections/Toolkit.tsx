import { skills } from "@/content";
import { Section } from "@/components/ui/Section";
import { ToolkitSteps } from "./ToolkitSteps";

export function Toolkit() {
  return (
    <Section
      id="toolkit"
      index="03"
      title="Toolkit"
      description="What I work across, from the database up. Scroll and watch the particles rebuild."
    >
      <ToolkitSteps groups={skills} />
    </Section>
  );
}

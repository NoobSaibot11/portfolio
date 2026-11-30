import { profile } from "@/content";
import { LinkButton } from "@/components/ui/LinkButton";
import { SectionLabel } from "@/components/ui/SectionLabel";
import { SplitWords } from "@/components/ui/SplitWords";
import { Magnetic } from "@/components/effects/Magnetic";
import styles from "./Contact.module.css";

/** Builds the contact buttons, skipping any link left empty in content/profile.ts. */
function contactLinks() {
  const { email, phone, github, linkedin, resume } = profile.links;
  return [
    email && { label: email, href: `mailto:${email}` },
    phone && { label: phone, href: `tel:${phone.replace(/\s/g, "")}` },
    github && { label: "GitHub", href: github },
    linkedin && { label: "LinkedIn", href: linkedin },
    resume && { label: "Résumé", href: resume },
  ].filter((link): link is { label: string; href: string } => Boolean(link));
}

/** Station 7 (Earth). The last stop: how to get in touch. */
export function Contact() {
  const [primary, ...rest] = contactLinks();

  return (
    <section id="contact" className={styles.section} data-station="earth" aria-labelledby="contact-title">
      <div className="container">
        <div className={styles.column}>
          <SectionLabel index="05" text="Contact" />
          <h2 id="contact-title" className={styles.title}>
            <SplitWords text="Let’s build something reliable." accent={1} />
          </h2>
          <p className={styles.text} data-reveal>
            Open to backend, full-stack and AI engineering roles. Based in {profile.location}, working with a team
            in the US today. The fastest way to reach me:
          </p>
          <ul className={styles.links} data-reveal>
            {primary && (
              <li>
                <Magnetic>
                  <LinkButton href={primary.href} variant="primary">
                    {primary.label}
                  </LinkButton>
                </Magnetic>
              </li>
            )}
            {rest.map((link) => (
              <li key={link.href}>
                <Magnetic>
                  <LinkButton href={link.href}>{link.label}</LinkButton>
                </Magnetic>
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}

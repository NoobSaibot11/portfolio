import { globe, profile } from "@/content";
import { LinkButton } from "@/components/ui/LinkButton";
import { InteractiveGrid } from "@/components/effects/InteractiveGrid";
import { GlobeCanvas } from "@/components/three/GlobeCanvas";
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

export function Contact() {
  const [primary, ...rest] = contactLinks();

  return (
    <section id="contact" className={`container ${styles.contact}`} aria-labelledby="contact-title">
      <div className={styles.panel} data-spotlight data-grid-host data-reveal>
        <div className={styles.glow} aria-hidden="true" />
        <InteractiveGrid cell={44} focus={[0.85, 0.05]} className={styles.grid} />

        <div className={styles.copy}>
          <p className={styles.index} aria-hidden="true">
            05 <span>/ Contact</span>
          </p>
          <h2 id="contact-title" className={styles.title}>
            Let&rsquo;s build something <em>reliable.</em>
          </h2>
          <p className={styles.text}>
            Open to backend, full-stack and AI engineering roles. Based in {profile.location}; the fastest way to
            reach me:
          </p>
          <ul className={styles.links}>
            {primary && (
              <li>
                <LinkButton href={primary.href} variant="primary">
                  {primary.label}
                </LinkButton>
              </li>
            )}
            {rest.map((link) => (
              <li key={link.href}>
                <LinkButton href={link.href}>{link.label}</LinkButton>
              </li>
            ))}
          </ul>
        </div>

        <div className={styles.visual} data-grid-ignore>
          <GlobeCanvas globe={globe} />
        </div>
      </div>
    </section>
  );
}

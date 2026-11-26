import { profile } from "@/content";
import { LinkButton } from "@/components/ui/LinkButton";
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
  return (
    <section id="contact" className={`container ${styles.contact}`} aria-labelledby="contact-title">
      <h2 id="contact-title" className={styles.title}>
        Let&rsquo;s build something <em>reliable.</em>
      </h2>
      <p className={styles.text}>Open to backend, full-stack and AI engineering roles. The fastest way to reach me:</p>
      <ul className={styles.links}>
        {contactLinks().map((link) => (
          <li key={link.href}>
            <LinkButton href={link.href}>{link.label}</LinkButton>
          </li>
        ))}
      </ul>
    </section>
  );
}

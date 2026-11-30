import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/sections/Hero";
import { TechMarquee } from "@/components/sections/TechMarquee";
import { Experience } from "@/components/sections/Experience";
import { Projects } from "@/components/sections/Projects";
import { Toolkit } from "@/components/sections/Toolkit";
import { About } from "@/components/sections/About";
import { Contact } from "@/components/sections/Contact";
import { SpotlightTracker } from "@/components/effects/SpotlightTracker";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>
      <Header />
      <main id="main">
        <Hero />
        <TechMarquee />
        <Experience />
        <Projects />
        <Toolkit />
        <About />
        <Contact />
      </main>
      <Footer />
      <SpotlightTracker />
    </>
  );
}

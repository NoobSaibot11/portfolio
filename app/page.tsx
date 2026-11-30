import { experience, globe, profile, skills } from "@/content";
import { SpaceCanvas } from "@/components/space/SpaceCanvas";
import { Loader } from "@/components/overlay/Loader";
import { FlightHud } from "@/components/overlay/FlightHud";
import { Cursor } from "@/components/overlay/Cursor";
import { RevealObserver } from "@/components/effects/RevealObserver";
import { Header } from "@/components/layout/Header";
import { Footer } from "@/components/layout/Footer";
import { Hero } from "@/components/sections/Hero";
import { Experience } from "@/components/sections/Experience";
import { Projects } from "@/components/sections/Projects";
import { Toolkit } from "@/components/sections/Toolkit";
import { About } from "@/components/sections/About";
import { Contact } from "@/components/sections/Contact";

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">
        Skip to content
      </a>

      {/* The 3D universe, fixed behind the page */}
      <SpaceCanvas
        experienceNames={experience[0]?.projects.map((p) => p.name) ?? []}
        morphShapes={skills.map((s) => s.shape)}
        globe={globe}
      />
      <Loader name={profile.name} />

      <Header />
      <main id="main">
        <Hero />
        <Experience />
        <Projects />
        <Toolkit />
        <About />
        <Contact />
      </main>
      <Footer />

      <FlightHud />
      <Cursor />
      <RevealObserver />
    </>
  );
}

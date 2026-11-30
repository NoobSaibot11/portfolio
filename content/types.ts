// Shapes of the site's content. Each content file is typed against these.

export type Profile = {
  name: string;
  shortName: string;
  role: string;
  location: string;
  /** Short "open to work" line shown in the pill above the headline. Empty hides it. */
  availability: string;
  headline: string;
  intro: string;
  about: string[];
  links: {
    github: string;
    linkedin: string;
    email: string;
    phone: string;
    resume: string;
  };
};

export type Metric = { value: string; label: string };

export type Project = {
  slug: string;
  title: string;
  tagline: string;
  summary: string;
  image: string;
  imageAlt: string;
  video?: string;
  metrics: Metric[];
  highlights: string[];
  stack: string[];
  repo: string;
};

export type ExperienceProject = {
  name: string;
  context: string;
  stack: string[];
  bullets: string[];
};

export type Job = {
  company: string;
  location: string;
  role: string;
  period: string;
  projects: ExperienceProject[];
};

export type Leadership = { title: string; text: string };

export type Education = {
  degree: string;
  school: string;
  location: string;
  year: string;
  detail: string;
};

/** Particle shapes the Toolkit section can morph into. */
export type ToolkitShape = "server" | "database" | "neural" | "code" | "loop";

export type SkillGroup = {
  group: string;
  /** One line shown under the group name in the Toolkit section. */
  blurb: string;
  /** What the particles form while this group is on screen. */
  shape: ToolkitShape;
  items: string[];
};

/** A place on the contact globe. */
export type GlobePlace = { label: string; detail: string; lat: number; lon: number };

export type GlobeContent = {
  home: GlobePlace;
  /** Places linked to home by an animated arc. */
  links: GlobePlace[];
};

/** One layer of the 3D stack diagram in the hero. */
export type StackLayer = { name: string; tech: string };

export type StackDiagram = {
  /** Drawn top to bottom. */
  layers: StackLayer[];
  /** The floating node that talks to the API layer. */
  ai: StackLayer;
};

/** A headline number in the About section; it counts up when scrolled into view. */
export type Highlight = {
  value: number;
  decimals?: number;
  prefix?: string;
  suffix?: string;
  label: string;
  detail: string;
};

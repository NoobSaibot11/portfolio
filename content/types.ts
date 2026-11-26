// Shapes of the site's content. Each content file is typed against these.

export type Profile = {
  name: string;
  shortName: string;
  role: string;
  location: string;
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

export type SkillGroup = { group: string; items: string[] };

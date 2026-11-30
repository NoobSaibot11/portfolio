# Portfolio

Personal portfolio site built with Next.js (App Router), TypeScript and three.js, exported as a static site.

## Project structure

```
app/
  layout.tsx            fonts, page metadata, theme script
  page.tsx              puts the sections together in order
  globals.css           color tokens (light/dark), base styles, scroll reveal, grain

components/
  layout/               parts on every page
    Header.tsx          sticky top bar with nav and scroll progress bar
    Footer.tsx
    ThemeToggle.tsx     light/dark switch (client component)
  sections/             one file per page section, in page order
    Hero.tsx            animated headline, interactive grid, 3D diagram
    TechMarquee.tsx     scrolling band of technologies
    Experience.tsx      timeline of cards
    Projects.tsx        list of ProjectCard
    ProjectCard.tsx     tilting demo video, metrics, highlights, stack
    Toolkit.tsx         skill groups beside the particle morph
    ToolkitSteps.tsx    scroll tracking that drives the morph (client component)
    About.tsx           bento grid: bio, education, numbers
    Contact.tsx         contact links beside the globe
  three/                three.js scenes, each loaded only when needed
    StackCanvas.tsx     hero: exploded stack of layers with packets and an AI node
    stackScene.ts
    particleMorph.ts    Toolkit: ~14k particles morphing between shapes (GPU shader)
    GlobeCanvas.tsx     Contact: dotted globe with an animated arc and markers
    globeScene.ts
  effects/              small client-side interactions
    InteractiveGrid.tsx grid that bends toward the cursor, lights a trail, ripples on click
    gridEffect.ts       the canvas drawing behind InteractiveGrid
    SpotlightTracker.tsx  feeds the cursor position to [data-spotlight] elements
    TiltCard.tsx        3D tilt + glare toward the cursor
    CountUp.tsx         numbers that count up when scrolled into view
  ui/                   small reusable pieces
    Section.tsx         numbered section with heading + description
    Card.tsx            bordered card with cursor glow
    LinkButton.tsx      pill link (primary / secondary)
    BulletList.tsx
    ChipList.tsx
    ArrowIcon.tsx

content/                everything shown on the site — edit these
  profile.ts            name, role, availability, headline, bio, contact links
  stack.ts              layers shown in the 3D diagram
  experience.ts         jobs and mentoring
  projects.ts           featured projects
  highlights.ts         headline numbers in the About section
  education.ts
  skills.ts             skill groups: blurb, particle shape, tools
  globe.ts              places and arcs on the contact globe
  types.ts              shapes of the data above
  index.ts              re-exports everything

public/projects/        project thumbnails and demo videos
```

Each component has its styles in a `*.module.css` file beside it.

## Effects and motion

- The 3D scenes are decorative: three.js downloads only after the page has rendered, the
  particles and globe load only as their sections approach, each pauses when off screen, and
  the page works without them (no WebGL, or a script fails).
- With **reduce motion** turned on in the OS, the 3D scenes stay still (the particles switch
  shapes without animating), the headline and reveals don't animate, the tech band stops
  scrolling, and numbers show their final value.
- Globe land data: Natural Earth via the `world-atlas` package.

## Edit your details

Change the files in `content/`; the page updates on save. Leave a link empty (`""`) in
`content/profile.ts` to hide its button. To add a project, add an entry to `content/projects.ts`
and put its image (and optional video) in `public/projects/`.

## Run locally

```bash
pnpm install
pnpm dev          # http://localhost:3000
```

## Build and deploy

```bash
pnpm build        # static site in ./out
```

- **Vercel**: import the repo; no settings needed.
- **Netlify / any static host**: build command `pnpm build`, publish directory `out`.
- **GitHub Pages**: serve `out/`. For a project page (`username.github.io/portfolio`) also set
  `basePath: "/portfolio"` in `next.config.ts`.

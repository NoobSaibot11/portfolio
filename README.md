# Portfolio

Personal portfolio site built with Next.js (App Router) and TypeScript, exported as a static site.

## Project structure

```
app/
  layout.tsx            fonts, page metadata, theme script
  page.tsx              puts the sections together in order
  globals.css           color tokens (light/dark), base styles, .container

components/
  layout/               parts on every page
    Header.tsx          sticky top bar with nav
    Footer.tsx
    ThemeToggle.tsx     light/dark switch (client component)
  sections/             one file per page section, in page order
    Hero.tsx
    Experience.tsx
    Projects.tsx        list of ProjectCard
    ProjectCard.tsx     video/image, metrics, highlights, stack
    About.tsx           bio, education, skills
    Contact.tsx
  ui/                   small reusable pieces
    Section.tsx         section wrapper with heading + description
    LinkButton.tsx      pill link (primary / secondary)
    BulletList.tsx
    ChipList.tsx
    ArrowIcon.tsx

content/                everything shown on the site — edit these
  profile.ts            name, role, headline, bio, contact links
  experience.ts         jobs and mentoring
  projects.ts           featured projects
  education.ts
  skills.ts
  types.ts              shapes of the data above
  index.ts              re-exports everything

public/projects/        project thumbnails and demo videos
```

Each component has its styles in a `*.module.css` file beside it.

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

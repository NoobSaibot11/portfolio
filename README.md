# Portfolio

Personal portfolio built with Next.js (App Router), TypeScript and three.js, exported as a static
site. The whole page is a scroll-driven journey through deep space: one full-screen 3D scene sits
behind the content, and scrolling flies the camera from one "station" to the next.

## The journey

| Section | Station | What you see |
| --- | --- | --- |
| Hero | Core | A black hole with a swirling particle accretion disk and lensed photon ring |
| Experience | Orbit | A blue star with a planet per project; the card you're reading lights its planet |
| Projects · Docs Assistant | Docs | A banded planet ringed by orbiting pages that fire citation beams into it |
| Projects · Stock Shop | Stock | A grid planet with a belt of inventory cubes; two orders race for one cube |
| Toolkit | Constellation | ~12k stars morphing into a shape per skill group as you scroll |
| About | Galaxy | A spiral galaxy turning faster near its core |
| Contact | Earth | A dotted Earth with a glowing arc from Pune to the US |

Around them: twinkling stars, nebula clouds, shooting stars, and dust that stretches into warp
streaks when you scroll fast. On top: a loading screen, a custom cursor, a flight map on the
right (click a stop to fly there), decoding section labels, word-by-word headings and magnetic
buttons.

## Project structure

```
app/
  layout.tsx            fonts, page metadata, the "js" class for entrance animations
  page.tsx              the 3D canvas, overlays, and the sections in order
  globals.css           colour tokens (dark), base styles, scroll reveal, CSS starfield fallback

components/
  space/                the 3D world (three.js), loaded after the page renders
    journey.ts          the flight plan: where each station is and how the camera frames it
    SpaceCanvas.tsx     fixed canvas + scroll/cursor tracking that drives the world
    world.ts            renderer, bloom, camera flight, quality fallback
    background.ts       stars, nebulae, warp streaks, shooting stars
    shared.ts           palette, GLSL noise, canvas textures (glow, nebula, labels)
    bus.ts              tiny message bus between the canvas, loader and flight map
    stations/           one file per station: core, orbits, docsWorld, stockWorld,
                        constellation (+ shapes), galaxy, earth
  overlay/              fixed UI on top of the page
    Loader.tsx          intro screen with real loading progress
    FlightHud.tsx       journey map (right) and sector/coordinates readout (bottom left)
    Cursor.tsx          dot + trailing ring cursor (mouse only)
  effects/              small client-side interactions
    RevealObserver.tsx  fades content in as it scrolls into view
    ScrambleText.tsx    labels that decode from random characters
    Magnetic.tsx        buttons that lean toward the cursor
    TiltCard.tsx        3D tilt + glare on the project videos
    CountUp.tsx         numbers that count up when scrolled into view
  sections/             one file per page section, in page order (each marks its station
                        with data-station)
  layout/               Header (with scroll progress), Footer
  ui/                   Panel (glass card), SectionLabel, SplitWords, LinkButton, ChipList,
                        BulletList, ArrowIcon

content/                everything shown on the site — edit these
  profile.ts            name, role, availability, headline, bio, contact links
  experience.ts         jobs and mentoring (project names label the planets)
  projects.ts           featured projects
  skills.ts             skill groups: blurb, constellation shape, tools
  highlights.ts         headline numbers in the About section
  education.ts
  globe.ts              places and arcs on Earth
  types.ts, index.ts

public/projects/        project thumbnails and demo videos
```

Each component has its styles in a `*.module.css` file beside it.

## Performance and accessibility

- The page content is plain HTML and shows immediately; three.js and the whole 3D world load
  afterwards as one lazy chunk. Only the station you're at (and the next one while flying) is
  drawn and animated.
- Phones and small screens get fewer particles, no bloom and a lower resolution. On any device,
  if frames stay slow the resolution and then the bloom are turned down automatically.
- Without WebGL (or if the script fails) a CSS starfield shows behind the same content.
- With **reduce motion** turned on, the camera jumps between stations instead of flying, nothing
  spins or drifts, there are no warp streaks, and text appears without animation. The custom
  cursor and magnetic buttons are off too.
- Globe land data: Natural Earth via the `world-atlas` package.

## Edit your details

Change the files in `content/`; the page updates on save. Leave a link empty (`""`) in
`content/profile.ts` to hide its button. Station positions and camera framing are in
`components/space/journey.ts`.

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

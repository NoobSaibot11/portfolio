// Work history and mentoring, shown in the "Experience" section.

import type { Job, Leadership } from "./types";

export const experience: Job[] = [
  {
    company: "Raja Software Labs",
    location: "Pune",
    role: "Software Engineer 1",
    period: "Jul 2024 – Present",
    projects: [
      {
        name: "Smart Energy Panel Platform",
        context: "Installer and homeowner mobile apps for a US smart-energy client (live homeowner app)",
        stack: ["React Native", "TypeScript", "Redux", "TanStack Query/Form", "GraphQL subscriptions", "Jest"],
        bullets: [
          "Cut Gen 2 app initial load time from 36s to 12s (67%) by removing over-fetched fields and splitting large GraphQL queries.",
          "Built 15+ screens and bottom sheets across 9 features for two Android/iOS apps in a ~50-developer team; resolved 80+ bugs across Gen 2 and Gen 3.",
          "Owned QR-code panel scanning (including the permission-denied flow) and breaker configuration with TanStack Form and Mutation.",
          "Removed launch splash-screen flicker in both apps by moving the custom splash out of the navigator into the app layer.",
        ],
      },
      {
        name: "AI Search",
        context: "Streaming AI answers across web, iOS and Android",
        stack: ["React", "Kotlin SDUI", "GraphQL", "gRPC", "Protocol Buffers", "Java / Spring Boot"],
        bullets: [
          "Defined Protocol Buffer contracts and changed Java/Spring Boot gRPC services, shipping 40+ fixes and requirement changes.",
          "Built the UI for an AI-generated answer alongside existing search, rendered on web, iOS and Android through a Kotlin server-driven UI layer.",
          "Turned streamed LLM output into live Markdown, updating as chunks arrive, with loading and error states.",
        ],
      },
      {
        name: "Support Portal",
        context: "Next.js web app for the client's support team",
        stack: ["Next.js App Router", "TypeScript", "Jotai", "TanStack Query", "GraphQL", "Cypress"],
        bullets: [
          "Fixed a Cypress E2E test failing 20% of runs that had been written off as flaky — traced to a race between fetching, setting state and clearing it on unmount.",
          "Built panel tagging for test-panel bookings and a date-time range filter for booked panels; fixed 10+ bugs.",
        ],
      },
    ],
  },
];

export const leadership: Leadership[] = [
  {
    title: "Instructor, internal Web Training series",
    text: "Taught ~60 engineers new to web, including senior engineers, the Next.js App Router and Server vs Client Components. Wrote the material and assignments and graded submissions.",
  },
  {
    title: "Knowledge transfer to the Support Portal team",
    text: "Ran product KT for a team of four: both mobile apps, protobuf-to-app mappings, and mocking server-to-app and app-to-portal events.",
  },
];

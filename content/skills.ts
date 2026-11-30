// Skill groups for the Toolkit section (and the scrolling tech band under the hero).
// `shape` picks what the particles form while that group is on screen:
// "server" | "database" | "neural" | "code" | "loop".

import type { SkillGroup } from "./types";

export const skills: SkillGroup[] = [
  {
    group: "Backend & APIs",
    blurb: "GraphQL BFFs, gRPC services and REST APIs, with auth and business rules enforced where the data lives.",
    shape: "server",
    items: ["Node.js", "GraphQL", "gRPC / Connect-RPC", "Protocol Buffers", "REST", "JWT auth", "Java / Spring Boot"],
  },
  {
    group: "Data",
    blurb: "PostgreSQL schemas and transactions that can't oversell, plus pgvector for search.",
    shape: "database",
    items: ["PostgreSQL", "Prisma", "pgvector", "Transactions & locking"],
  },
  {
    group: "AI & retrieval",
    blurb: "RAG on Claude with hand-built retrieval and reranking, and evals that pick the defaults.",
    shape: "neural",
    items: ["RAG pipelines", "Claude API", "Embeddings & vector search", "Retrieval evaluation"],
  },
  {
    group: "Frontend & mobile",
    blurb: "React Native and Next.js apps in production for a US smart-energy client.",
    shape: "code",
    items: ["TypeScript", "React", "React Native", "Next.js", "TanStack Query", "Redux", "Jotai"],
  },
  {
    group: "Testing & delivery",
    blurb: "Tests that try to break things, Dockerized stacks, and CI on every pull request.",
    shape: "loop",
    items: ["Jest", "Vitest", "Cypress", "Playwright", "Docker Compose", "nginx", "GitHub Actions"],
  },
];

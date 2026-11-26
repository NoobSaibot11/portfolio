// Skill groups, shown next to the bio under "About".

import type { SkillGroup } from "./types";

export const skills: SkillGroup[] = [
  { group: "Backend & APIs", items: ["Node.js", "GraphQL", "gRPC / Connect-RPC", "Protocol Buffers", "REST", "JWT auth", "Java / Spring Boot"] },
  { group: "Data", items: ["PostgreSQL", "Prisma", "pgvector", "Transactions & locking"] },
  { group: "AI & retrieval", items: ["RAG pipelines", "Claude API", "Embeddings & vector search", "Retrieval evaluation"] },
  { group: "Frontend & mobile", items: ["TypeScript", "React", "React Native", "Next.js", "TanStack Query", "Redux", "Jotai"] },
  { group: "Testing & delivery", items: ["Jest", "Vitest", "Cypress", "Playwright", "Docker Compose", "nginx", "GitHub Actions"] },
];

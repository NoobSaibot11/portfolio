// Layers of the interactive 3D diagram in the hero, drawn top to bottom.
// Keep names short: on phones only the name is shown, not the tech list.

import type { StackDiagram } from "./types";

export const stackDiagram: StackDiagram = {
  layers: [
    { name: "Interface", tech: "React · Next.js · React Native" },
    { name: "API", tech: "GraphQL · REST · Node.js" },
    { name: "Services", tech: "gRPC · Protobuf · Spring Boot" },
    { name: "Data", tech: "PostgreSQL · Prisma · pgvector" },
  ],
  ai: { name: "AI", tech: "Claude · RAG · evals" },
};

// Featured projects, shown in the "Selected projects" section.
// Images and videos live in /public/projects.

import type { Project } from "./types";

export const projects: Project[] = [
  {
    slug: "docs-assistant",
    title: "Docs Assistant",
    tagline: "Grounded answers from four framework docs, with citations",
    summary:
      "Ask a question about the React Native, Next.js, Angular or Jest docs and get a streamed answer that cites the exact sections it used — or says plainly that the docs don't cover it.",
    image: "/projects/docs-assistant.jpg",
    imageAlt: "Docs Assistant: four docs sites, one question",
    video: "/projects/docs-assistant.mp4",
    metrics: [
      { value: "98.3%", label: "hit@5 retrieval" },
      { value: "100%", label: "refusal accuracy" },
      { value: "~1¢", label: "per question" },
    ],
    highlights: [
      "Hand-written retrieval on Postgres + pgvector: vector search for the top 20, Voyage rerank to the best 5, then a similarity gate.",
      "Ingests ~8,900 chunks from pinned doc versions, stripping MDX on the syntax tree and chunking by heading.",
      "A 68-question eval scores retrieval, faithfulness, refusals, latency and cost — it chose every default, including the reranker.",
      "Streams NDJSON events (sources, text, citations, usage); every request is logged with latency and token counts.",
    ],
    stack: ["Next.js", "TypeScript", "PostgreSQL", "pgvector", "Prisma", "Claude API", "Voyage AI", "Docker", "Playwright"],
    repo: "https://github.com/NoobSaibot11/docs-assistant",
  },
  {
    slug: "stock-shop",
    title: "E-commerce Stock Management",
    tagline: "1 left, 2 buyers, 1 sale — checkout that can't oversell",
    summary:
      "A full-stack inventory and checkout system: a React frontend, a GraphQL backend-for-frontend and a gRPC inventory service on PostgreSQL, with JWT auth and live order tracking over a gRPC server stream.",
    image: "/projects/stock-shop.jpg",
    imageAlt: "Stock Shop: one item left, two buyers, one sale",
    video: "/projects/stock-shop.mp4",
    metrics: [
      { value: "20 → 5", label: "concurrent buys, never oversold" },
      { value: "3", label: "services behind nginx" },
      { value: "80", label: "tests, 66 on real PostgreSQL" },
    ],
    highlights: [
      "Stock is reserved with one conditional UPDATE inside a transaction, rows locked in a fixed order to avoid deadlocks, backed by a CHECK constraint.",
      "The gRPC service owns the data and every business rule; the GraphQL BFF only shapes data and maps status codes to error codes.",
      "Auth tests cover expired, forged, tampered and alg:none tokens; the test harness refuses to touch any database not named *_test.",
      "CI type-checks and tests against real PostgreSQL, then boots the whole Compose stack and smoke-tests it through nginx.",
    ],
    stack: ["TypeScript", "React", "GraphQL", "gRPC", "Protocol Buffers", "PostgreSQL", "Prisma", "JWT", "Docker", "GitHub Actions"],
    repo: "https://github.com/NoobSaibot11/E-commerse-Stock-Management",
  },
];

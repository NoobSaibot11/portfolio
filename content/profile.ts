// Your name, headline, bio and contact links.
// Leave a link empty ("") to hide its button.

import type { Profile } from "./types";

export const profile: Profile = {
  name: "Majahar Kazi",
  shortName: "Majahar",
  role: "Backend · Full-Stack · AI Developer",
  location: "Pune, India",
  availability: "Open to backend, full-stack & AI roles",
  headline: "I build backends that stay correct under load.",
  intro:
    "From React and Next.js front ends down to transactional APIs, gRPC services and AI retrieval pipelines, in TypeScript and Java. I care about the parts users never see: data that can't drift, errors with one shape, and numbers that prove a design choice.",
  about: [
    "I'm a software engineer at Raja Software Labs, working on apps for a US smart-energy client. Day to day that means React Native and Next.js on top of GraphQL — and, increasingly, the layer underneath: Protocol Buffer contracts and Java/Spring Boot gRPC services.",
    "On my own projects I go further down the stack: PostgreSQL transactions, gRPC microservices and retrieval pipelines. I write tests that try to break things — twenty concurrent checkouts racing for five items, forged and expired tokens, questions the docs don't answer — and I let measurements, not hunches, pick the defaults.",
  ],
  links: {
    github: "https://github.com/NoobSaibot11",
    linkedin: "https://www.linkedin.com/in/majahar-kazi",
    email: "majahar1152003@gmail.com",
    phone: "+91 81492 84844",
    resume: "", // TODO: e.g. "/resume.pdf" after adding it to /public (leave empty to hide)
  },
};

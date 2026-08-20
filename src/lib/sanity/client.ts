import "server-only";

import { createClient } from "@sanity/client";

export const SANITY_API_VERSION = process.env.SANITY_API_VERSION || "2026-08-19";
export const SANITY_PROJECT_ID = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "l4hrmf0b";
export const SANITY_DATASET = process.env.NEXT_PUBLIC_SANITY_DATASET || "production";

const readToken = process.env.SANITY_API_READ_TOKEN || process.env.SANITY_API_TOKEN;
const writeToken = process.env.SANITY_API_WRITE_TOKEN || process.env.SANITY_API_TOKEN;

export const catalogClient = createClient({
  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,
  apiVersion: SANITY_API_VERSION,
  perspective: "published",
  useCdn: true,
  token: readToken,
});

export const directReadClient = createClient({
  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,
  apiVersion: SANITY_API_VERSION,
  perspective: "published",
  useCdn: false,
  token: writeToken ?? readToken,
});

export const writeClient = createClient({
  projectId: SANITY_PROJECT_ID,
  dataset: SANITY_DATASET,
  apiVersion: SANITY_API_VERSION,
  perspective: "published",
  useCdn: false,
  token: writeToken,
});

export function hasSanityReadCredentials(): boolean {
  return Boolean(readToken || writeToken);
}

export function hasSanityWriteCredentials(): boolean {
  return Boolean(writeToken);
}

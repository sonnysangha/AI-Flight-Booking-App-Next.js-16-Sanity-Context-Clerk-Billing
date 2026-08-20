import {anthropic} from '@ai-sdk/anthropic'
import {createClient} from '@sanity/client'
import {classifyConversations} from '@sanity/context/insights'

const API_VERSION = '2026-08-19'
const AGENT_ID = 'flight-concierge'
const CONVERSATION_TYPE = 'sanity.agentContextConversation'
const RETENTION_DAYS = 30
const RETENTION_BATCH_SIZE = 100
const MAX_RETENTION_PASSES = 20

export type InsightsClassificationSummary = {
  classified: number
  failed: number
  found: number
  pruned: number
  retentionDays: number
}

export type RunInsightsClassificationOptions = {
  projectId: string
  dataset: string
  token: string
  limit?: number
  cooldownMinutes?: number
  now?: Date
}

type RevisionedConversation = {
  _id: string
  _rev: string
}

/**
 * Runs the official Context Insights classifier without creating documents.
 * The same entry point is used by the protected Vercel cron route and the
 * local maintenance command.
 */
export async function runInsightsClassification(
  options: RunInsightsClassificationOptions,
): Promise<InsightsClassificationSummary> {
  assertConfiguration(options)

  const client = createClient({
    projectId: options.projectId,
    dataset: options.dataset,
    apiVersion: API_VERSION,
    token: options.token,
    useCdn: false,
  })

  const now = options.now ?? new Date()
  const pruned = await pruneExpiredConversations(client, now)
  const result = await classifyConversations({
    client,
    model: anthropic('claude-haiku-4-5'),
    agentId: AGENT_ID,
    limit: options.limit ?? 100,
    cooldownMinutes: options.cooldownMinutes ?? 10,
    concurrency: 3,
    telemetry: {
      shareMetrics: true,
      shareConversations: false,
    },
  })

  return {
    classified: result.successCount,
    failed: result.errorCount,
    found: result.totalFound,
    pruned,
    retentionDays: RETENTION_DAYS,
  }
}

function assertConfiguration(options: RunInsightsClassificationOptions): void {
  if (!process.env.ANTHROPIC_API_KEY) {
    throw new Error('ANTHROPIC_API_KEY is required for Context Insights classification')
  }
  if (!options.projectId || !options.dataset || !options.token) {
    throw new Error('Sanity project, dataset, and write token are required')
  }
}

async function pruneExpiredConversations(
  client: ReturnType<typeof createClient>,
  now: Date,
): Promise<number> {
  const cutoff = new Date(
    now.getTime() - RETENTION_DAYS * 24 * 60 * 60 * 1_000,
  ).toISOString()
  const timestamp = now.toISOString()
  let pruned = 0

  for (let pass = 0; pass < MAX_RETENTION_PASSES; pass += 1) {
    const expired = await client.fetch<RevisionedConversation[]>(
      `*[
        _type == $type &&
        agentId == $agentId &&
        (
          retentionExpiresAt <= $now ||
          (!defined(retentionExpiresAt) && coalesce(messagesUpdatedAt, startedAt, _createdAt) <= $cutoff)
        )
      ] | order(coalesce(retentionExpiresAt, messagesUpdatedAt, startedAt, _createdAt) asc)[0...${RETENTION_BATCH_SIZE}]{_id, _rev}`,
      {
        type: CONVERSATION_TYPE,
        agentId: AGENT_ID,
        now: timestamp,
        cutoff,
      },
      {perspective: 'published'},
    )

    if (expired.length === 0) return pruned

    await client.mutate(
      expired.map((conversation) => ({
        delete: {
          query: `*[
            _id == $id && _rev == $revision &&
            _type == $type && agentId == $agentId &&
            (
              retentionExpiresAt <= $now ||
              (!defined(retentionExpiresAt) && coalesce(messagesUpdatedAt, startedAt, _createdAt) <= $cutoff)
            )
          ]._id`,
          params: {
            id: conversation._id,
            revision: conversation._rev,
            type: CONVERSATION_TYPE,
            agentId: AGENT_ID,
            now: timestamp,
            cutoff,
          },
        },
      })),
      {visibility: 'sync'},
    )
    pruned += expired.length

    if (expired.length < RETENTION_BATCH_SIZE) return pruned
  }

  throw new Error('Context Insights retention cleanup exceeded its bounded pass limit')
}

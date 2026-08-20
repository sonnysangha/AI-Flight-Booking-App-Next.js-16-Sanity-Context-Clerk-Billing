import {timingSafeEqual} from 'node:crypto'

import {runInsightsClassification} from '@aerodesk/classify-conversations'

export const runtime = 'nodejs'
// A full bounded batch can take a little over two minutes at classifier
// concurrency 3. Leave enough headroom for retention cleanup and Content Lake
// commits so a scheduled run does not time out after doing partial work.
export const maxDuration = 300

export async function GET(request: Request) {
  if (!isAuthorizedCronRequest(request)) {
    return Response.json(
      {ok: false, error: 'Unauthorized'},
      {status: 401, headers: {'Cache-Control': 'no-store'}},
    )
  }

  const projectId = process.env.NEXT_PUBLIC_SANITY_PROJECT_ID
  const dataset = process.env.NEXT_PUBLIC_SANITY_DATASET
  const token = process.env.SANITY_API_WRITE_TOKEN

  if (!projectId || !dataset || !token || !process.env.ANTHROPIC_API_KEY) {
    console.error('Context Insights cron is missing required server configuration')
    return Response.json(
      {ok: false, error: 'Classifier configuration is incomplete'},
      {status: 503, headers: {'Cache-Control': 'no-store'}},
    )
  }

  try {
    const summary = await runInsightsClassification({projectId, dataset, token})
    console.info('Context Insights classification complete', summary)

    return Response.json(
      {ok: summary.failed === 0, ...summary},
      {
        status: summary.failed === 0 ? 200 : 502,
        headers: {'Cache-Control': 'no-store'},
      },
    )
  } catch (error) {
    console.error(
      'Context Insights classification failed',
      error instanceof Error ? error.message : 'Unknown classifier error',
    )
    return Response.json(
      {ok: false, error: 'Classification failed'},
      {status: 502, headers: {'Cache-Control': 'no-store'}},
    )
  }
}

function isAuthorizedCronRequest(request: Request): boolean {
  const secret = process.env.CRON_SECRET
  const authorization = request.headers.get('authorization')
  if (!secret || !authorization) return false

  const expected = Buffer.from(`Bearer ${secret}`)
  const received = Buffer.from(authorization)
  return expected.length === received.length && timingSafeEqual(expected, received)
}

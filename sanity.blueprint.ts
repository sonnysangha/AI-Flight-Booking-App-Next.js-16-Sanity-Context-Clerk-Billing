import {defineBlueprint} from '@sanity/blueprints'

/**
 * This stack intentionally has no scheduled resources. The organization has
 * reached its Scheduled Functions quota, so Context Insights classification
 * runs through the protected Vercel cron route instead.
 */
export default defineBlueprint({resources: []})

import {scheduledEventHandler} from '@sanity/functions'

import {runInsightsClassification} from './classifier.js'

export const handler = scheduledEventHandler(async ({context}) => {
  if (!context.clientOptions?.token) {
    throw new Error('The classifier function did not receive a Sanity robot token')
  }

  const projectId = process.env.SANITY_PROJECT_ID
  const dataset = process.env.SANITY_DATASET
  if (!projectId || !dataset) {
    throw new Error('SANITY_PROJECT_ID and SANITY_DATASET are required')
  }

  const summary = await runInsightsClassification({
    projectId,
    dataset,
    token: context.clientOptions.token,
  })

  console.log(JSON.stringify(summary))
})

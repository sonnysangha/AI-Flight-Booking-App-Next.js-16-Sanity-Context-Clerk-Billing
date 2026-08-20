import {defineCliConfig} from 'sanity/cli'

const projectId =
  process.env.SANITY_STUDIO_PROJECT_ID ||
  process.env.NEXT_PUBLIC_SANITY_PROJECT_ID ||
  'l4hrmf0b'
const dataset =
  process.env.SANITY_STUDIO_DATASET || process.env.NEXT_PUBLIC_SANITY_DATASET || 'production'
const registerExternalStudio = process.env.SANITY_REGISTER_EXTERNAL === 'true'
const deployedStudioAppIds: Record<string, string> = {
  production: 'uveg4r4dezevy1thlvxhatrh',
  test: 'afjt0wg6q0tfenz49avl1xw9',
}
const externalStudioAppId = 'a4zma9o1nqlvqjv7jep4lj1e'

export default defineCliConfig({
  api: {
    projectId,
    dataset,
  },
  // Keep the two existing hosted Studio registrations untouched. The embedded Studio has its
  // own app ID so repeat registration updates that entry instead of creating duplicates.
  ...(registerExternalStudio
    ? {
        deployment: {
          appId: process.env.SANITY_EXTERNAL_STUDIO_APP_ID || externalStudioAppId,
          autoUpdates: false,
        },
      }
    : {
        deployment: {
          appId: process.env.SANITY_STUDIO_APP_ID || deployedStudioAppIds[dataset],
          /**
           * Enable auto-updates for studios.
           * Learn more at https://www.sanity.io/docs/studio/latest-version-of-sanity#k47faf43faf56
           */
          autoUpdates: true,
        },
      }),
  typegen: {
    enabled: true,
    // Keep TypeGen out of installed Agent skill examples and the independently built Function.
    path: './{src,sanity}/**/*.{ts,tsx,js,jsx,mjs}',
    schema: './schema.json',
    generates: './sanity.types.ts',
    overloadClientMethods: true,
  },
})

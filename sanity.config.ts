"use client";

import { defineConfig } from "sanity";
import { structureTool } from "sanity/structure";
import { visionTool } from "@sanity/vision";
import { contextPlugin } from "@sanity/context/studio";
import { SearchIcon } from "@sanity/icons/Search";
import { schemaTypes } from "./sanity/schemaTypes";
import { structure } from "./sanity/structure";
import { OpenFlightForSaleAction } from "./sanity/actions/OpenFlightForSaleAction";
import { AeroDeskStudioIcon } from "./sanity/components/AeroDeskStudioIcon";
import { AeroDeskStudioNavbar } from "./sanity/components/AeroDeskStudioNavbar";
import { AeroDeskStudioToolMenu } from "./sanity/components/AeroDeskStudioToolMenu";
import { aeroDeskStudioTheme } from "./sanity/studioTheme";

const operationalTypes = new Set([
  "booking",
  "seatState",
  "ticket",
  "sanity.agentContextConversation",
]);

export default defineConfig({
  name: "default",
  title: "AeroDesk Studio",
  subtitle: "Schedule, cabins, fares and concierge knowledge",
  icon: AeroDeskStudioIcon,
  theme: aeroDeskStudioTheme,
  basePath: "/studio",

  // These values are part of the browser-delivered Studio configuration. Tokens stay server-only.
  projectId: process.env.NEXT_PUBLIC_SANITY_PROJECT_ID || "l4hrmf0b",
  dataset: process.env.NEXT_PUBLIC_SANITY_DATASET || "production",

  plugins: [
    structureTool({ structure, title: "Operations", icon: AeroDeskStudioIcon }),
    visionTool({
      defaultApiVersion: "2026-08-01",
      title: "GROQ Lab",
      icon: SearchIcon,
    }),
    contextPlugin({ insights: { enabled: true } }),
  ],

  schema: {
    types: schemaTypes,
  },

  studio: {
    components: {
      navbar: AeroDeskStudioNavbar,
      toolMenu: AeroDeskStudioToolMenu,
    },
  },

  document: {
    actions: (previousActions, context) => {
      if (operationalTypes.has(context.schemaType)) return [];
      if (context.schemaType === "flight")
        return [OpenFlightForSaleAction, ...previousActions];
      return previousActions;
    },
    newDocumentOptions: (previousOptions) =>
      previousOptions.filter(
        (option) => !operationalTypes.has(option.templateId),
      ),
  },
});

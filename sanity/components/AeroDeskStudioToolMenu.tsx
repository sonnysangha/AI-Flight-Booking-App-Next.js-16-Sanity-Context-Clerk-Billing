import type { Tool, ToolMenuProps } from "sanity";

const toolPresentation: Record<string, { order: number; title: string }> = {
  structure: { order: 0, title: "Operations" },
  "agent-insights": { order: 1, title: "Concierge Insights" },
  vision: { order: 2, title: "GROQ Lab" },
};

function presentTool(tool: Tool) {
  const presentation = toolPresentation[tool.name];

  return presentation ? { ...tool, title: presentation.title } : tool;
}

function toolOrder(tool: Tool) {
  return toolPresentation[tool.name]?.order ?? Number.MAX_SAFE_INTEGER;
}

export function AeroDeskStudioToolMenu(props: ToolMenuProps) {
  const tools = props.tools
    .map(presentTool)
    .sort((left, right) => toolOrder(left) - toolOrder(right));

  return props.renderDefault({ ...props, tools });
}

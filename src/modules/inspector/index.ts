export { routeInspectorQuery, canAnswerDeterministically } from "@/modules/inspector/router";
export { runInspectorOrchestrator, callInspectorOpenAI } from "@/modules/inspector/orchestrator";
export {
  searchProductsTool,
  getProductBySlugTool,
  getRelatedTool,
  getPoliciesTool,
  listCategoriesTool,
  gatherToolsForQuery,
  formatToolBundleForPrompt,
} from "@/modules/inspector/tools";
export type {
  InspectorChatTurn,
  InspectorOrchestratorRequest,
  InspectorOrchestratorResult,
  InspectorSource,
  InspectorUsageLog,
  InspectorIntent,
} from "@/modules/inspector/schemas";

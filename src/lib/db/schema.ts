import {
  boolean,
  doublePrecision,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uuid,
} from "drizzle-orm/pg-core";
import { relations, sql } from "drizzle-orm";

// ---------- enums ----------
export const ticketStatus = pgEnum("ticket_status", [
  "open",
  "in_progress",
  "resolved",
  "escalated",
  "closed",
]);
export const messageRole = pgEnum("message_role", [
  "customer",
  "agent",
  "system",
]);
export const runStatus = pgEnum("run_status", [
  "running",
  "resolved",
  "escalated",
  "failed",
]);
export const stepType = pgEnum("step_type", [
  "retrieve",
  "draft",
  "critique",
  "consensus",
  "decide",
]);
export const escalationStatus = pgEnum("escalation_status", [
  "pending",
  "resolved",
]);
export const userRole = pgEnum("user_role", ["owner", "admin", "agent"]);
export const milestoneStatus = pgEnum("milestone_status", [
  "pending",
  "in_progress",
  "completed",
]);

// ---------- tenancy ----------
export const organizations = pgTable("organizations", {
  id: uuid("id").primaryKey().defaultRandom(),
  name: text("name").notNull(),
  slug: text("slug").notNull().unique(),
  resolutionThreshold: doublePrecision("resolution_threshold")
    .notNull()
    .default(0.72), // min confidence to auto-resolve instead of escalate
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  email: text("email").notNull().unique(),
  name: text("name"),
  passwordHash: text("password_hash"), // null when using Clerk
  externalAuthId: text("external_auth_id"), // Clerk user id
  role: userRole("role").notNull().default("owner"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ---------- knowledge base (RAG source) ----------
export const knowledgeArticles = pgTable("knowledge_articles", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  body: text("body").notNull(),
  url: text("url"),
  tags: text("tags").array().notNull().default(sql`'{}'::text[]`),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

// ---------- tickets ----------
export const tickets = pgTable("tickets", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  externalId: text("external_id"),
  channel: text("channel").notNull().default("email"),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  customerEmail: text("customer_email"),
  customerName: text("customer_name"),
  status: ticketStatus("status").notNull().default("open"),
  priority: text("priority").notNull().default("normal"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const ticketMessages = pgTable("ticket_messages", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  role: messageRole("role").notNull(),
  body: text("body").notNull(),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ---------- agent runs & traces ----------
export const agentRuns = pgTable("agent_runs", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  status: runStatus("status").notNull().default("running"),
  confidence: doublePrecision("confidence"),
  resolutionText: text("resolution_text"),
  escalated: boolean("escalated").notNull().default(false),
  modelRoute: jsonb("model_route"), // which models were used at each tier
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  latencyMs: integer("latency_ms").notNull().default(0),
  error: text("error"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
});

export const runSteps = pgTable("run_steps", {
  id: uuid("id").primaryKey().defaultRandom(),
  runId: uuid("run_id")
    .notNull()
    .references(() => agentRuns.id, { onDelete: "cascade" }),
  idx: integer("idx").notNull(),
  type: stepType("type").notNull(),
  label: text("label").notNull(),
  model: text("model"),
  input: jsonb("input"),
  output: jsonb("output"),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  latencyMs: integer("latency_ms").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ---------- human-in-the-loop ----------
export const escalations = pgTable("escalations", {
  id: uuid("id").primaryKey().defaultRandom(),
  ticketId: uuid("ticket_id")
    .notNull()
    .references(() => tickets.id, { onDelete: "cascade" }),
  runId: uuid("run_id").references(() => agentRuns.id, {
    onDelete: "set null",
  }),
  reason: text("reason").notNull(),
  draftReply: text("draft_reply"), // agent's best attempt for the human to edit
  status: escalationStatus("status").notNull().default("pending"),
  humanResponse: text("human_response"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  resolvedAt: timestamp("resolved_at"),
});

// ---------- evals (the moat) ----------
export const evalSuites = pgTable("eval_suites", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const evalCases = pgTable("eval_cases", {
  id: uuid("id").primaryKey().defaultRandom(),
  suiteId: uuid("suite_id")
    .notNull()
    .references(() => evalSuites.id, { onDelete: "cascade" }),
  subject: text("subject").notNull(),
  body: text("body").notNull(),
  expectedAction: text("expected_action").notNull(), // "resolve" | "escalate"
  expectedResolution: text("expected_resolution"),
  rubric: text("rubric"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const evalResults = pgTable("eval_results", {
  id: uuid("id").primaryKey().defaultRandom(),
  suiteId: uuid("suite_id")
    .notNull()
    .references(() => evalSuites.id, { onDelete: "cascade" }),
  caseId: uuid("case_id")
    .notNull()
    .references(() => evalCases.id, { onDelete: "cascade" }),
  batchId: uuid("batch_id").notNull(),
  passed: boolean("passed").notNull(),
  score: doublePrecision("score").notNull(),
  predictedAction: text("predicted_action"),
  judgeRationale: text("judge_rationale"),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

// ---------- internal build progress (also rendered at /build) ----------
export const roadmapMilestones = pgTable("roadmap_milestones", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull().unique(),
  title: text("title").notNull(),
  description: text("description"),
  status: milestoneStatus("status").notNull().default("pending"),
  order: integer("order").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const roadmapTasks = pgTable("roadmap_tasks", {
  id: uuid("id").primaryKey().defaultRandom(),
  milestoneId: uuid("milestone_id")
    .notNull()
    .references(() => roadmapMilestones.id, { onDelete: "cascade" }),
  title: text("title").notNull(),
  status: milestoneStatus("status").notNull().default("pending"),
  order: integer("order").notNull().default(0),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const progressMetrics = pgTable("progress_metrics", {
  id: uuid("id").primaryKey().defaultRandom(),
  key: text("key").notNull(),
  label: text("label").notNull(),
  value: doublePrecision("value").notNull(),
  target: doublePrecision("target"),
  unit: text("unit"),
  recordedAt: timestamp("recorded_at").notNull().defaultNow(),
});

// ---------- relations ----------
export const ticketRelations = relations(tickets, ({ many, one }) => ({
  messages: many(ticketMessages),
  runs: many(agentRuns),
  org: one(organizations, {
    fields: [tickets.orgId],
    references: [organizations.id],
  }),
}));

export const runRelations = relations(agentRuns, ({ many, one }) => ({
  steps: many(runSteps),
  ticket: one(tickets, {
    fields: [agentRuns.ticketId],
    references: [tickets.id],
  }),
}));

export const stepRelations = relations(runSteps, ({ one }) => ({
  run: one(agentRuns, {
    fields: [runSteps.runId],
    references: [agentRuns.id],
  }),
}));

export const milestoneRelations = relations(roadmapMilestones, ({ many }) => ({
  tasks: many(roadmapTasks),
}));

export const roadmapTaskRelations = relations(roadmapTasks, ({ one }) => ({
  milestone: one(roadmapMilestones, {
    fields: [roadmapTasks.milestoneId],
    references: [roadmapMilestones.id],
  }),
}));

// ============================================================================
// PLATFORM: visual agent builder, marketplace, SDK/API
// ============================================================================

export const agentStatus = pgEnum("agent_status", ["draft", "published"]);
export const agentVisibility = pgEnum("agent_visibility", ["private", "public"]);
export const execStatus = pgEnum("exec_status", ["running", "succeeded", "failed"]);

/**
 * A user-built agent: a node graph authored in the visual builder.
 * `graph` is { nodes: BuilderNode[], edges: BuilderEdge[] } (see lib/builder/types).
 */
export const builderAgents = pgTable("builder_agents", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  description: text("description"),
  category: text("category").notNull().default("general"),
  graph: jsonb("graph").notNull(),
  status: agentStatus("status").notNull().default("draft"),
  visibility: agentVisibility("visibility").notNull().default("private"),
  // marketplace provenance: where a public agent was cloned from (null if original)
  forkedFrom: uuid("forked_from"),
  installCount: integer("install_count").notNull().default(0),
  ratingSum: integer("rating_sum").notNull().default(0),
  ratingCount: integer("rating_count").notNull().default(0),
  createdBy: uuid("created_by").references(() => users.id, { onDelete: "set null" }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
  updatedAt: timestamp("updated_at").notNull().defaultNow(),
});

export const builderExecutions = pgTable("builder_executions", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id")
    .notNull()
    .references(() => builderAgents.id, { onDelete: "cascade" }),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  status: execStatus("status").notNull().default("running"),
  input: jsonb("input"),
  output: jsonb("output"),
  error: text("error"),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  inputTokens: integer("input_tokens").notNull().default(0),
  outputTokens: integer("output_tokens").notNull().default(0),
  latencyMs: integer("latency_ms").notNull().default(0),
  source: text("source").notNull().default("ui"), // ui | api
  createdAt: timestamp("created_at").notNull().defaultNow(),
  finishedAt: timestamp("finished_at"),
});

export const builderExecutionSteps = pgTable("builder_execution_steps", {
  id: uuid("id").primaryKey().defaultRandom(),
  executionId: uuid("execution_id")
    .notNull()
    .references(() => builderExecutions.id, { onDelete: "cascade" }),
  idx: integer("idx").notNull(),
  nodeId: text("node_id").notNull(),
  nodeType: text("node_type").notNull(),
  label: text("label").notNull(),
  model: text("model"),
  input: jsonb("input"),
  output: jsonb("output"),
  costUsd: doublePrecision("cost_usd").notNull().default(0),
  latencyMs: integer("latency_ms").notNull().default(0),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const marketplaceInstalls = pgTable("marketplace_installs", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  sourceAgentId: uuid("source_agent_id")
    .notNull()
    .references(() => builderAgents.id, { onDelete: "cascade" }),
  clonedAgentId: uuid("cloned_agent_id").references(() => builderAgents.id, {
    onDelete: "set null",
  }),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const agentRatings = pgTable("agent_ratings", {
  id: uuid("id").primaryKey().defaultRandom(),
  agentId: uuid("agent_id")
    .notNull()
    .references(() => builderAgents.id, { onDelete: "cascade" }),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  stars: integer("stars").notNull(),
  review: text("review"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const apiKeys = pgTable("api_keys", {
  id: uuid("id").primaryKey().defaultRandom(),
  orgId: uuid("org_id")
    .notNull()
    .references(() => organizations.id, { onDelete: "cascade" }),
  name: text("name").notNull(),
  prefix: text("prefix").notNull(), // first chars shown in UI
  keyHash: text("key_hash").notNull(), // sha-256 of the full key
  lastUsedAt: timestamp("last_used_at"),
  createdAt: timestamp("created_at").notNull().defaultNow(),
});

export const builderAgentRelations = relations(builderAgents, ({ many }) => ({
  executions: many(builderExecutions),
  ratings: many(agentRatings),
}));

export const builderExecutionRelations = relations(builderExecutions, ({ many, one }) => ({
  steps: many(builderExecutionSteps),
  agent: one(builderAgents, {
    fields: [builderExecutions.agentId],
    references: [builderAgents.id],
  }),
}));

export const builderExecutionStepRelations = relations(builderExecutionSteps, ({ one }) => ({
  execution: one(builderExecutions, {
    fields: [builderExecutionSteps.executionId],
    references: [builderExecutions.id],
  }),
}));

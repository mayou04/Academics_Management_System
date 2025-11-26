import { z } from "zod";
import { ComparisonOps } from "../shared/_legacy";

export type RequisiteUINode = {
  description: string;
  satisfied: boolean;
  children?: RequisiteUINode[];
};

// Base requisite schema
const BaseRequisiteZodSchema = z.object({
  type: z.string(),
});

// Simplified approach - let TypeScript infer the recursive types
const RequisiteZodSchema: z.ZodTypeAny = z.lazy(() =>
  z.discriminatedUnion("type", [
    AndNodeZodSchema,
    OrNodeZodSchema,
    NotNodeZodSchema,
    CourseNodeZodSchema,
    MinimumOfNodeZodSchema,
    QueryNodeZodSchema,
    AttributeNodeZodSchema,
    ContextNodeZodSchema,
    ConstraintNodeZodSchema,
  ]),
);

/** Logical AND operation */
export const AndNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("AND"),
  children: z.lazy(() => z.array(RequisiteZodSchema)),
});

/** Logical OR operation */
export const OrNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("OR"),
  children: z.lazy(() => z.array(RequisiteZodSchema)),
});

/** Logical NOT operation */
export const NotNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("NOT"),
  child: z.lazy(() => RequisiteZodSchema),
});

/** Requirement for a specific course */
export const CourseNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("COURSE"),
  courseId: z.string(),
  credits: z.union([z.number(), z.tuple([z.number(), z.number()])]).optional(),
  isCorequisite: z.boolean().default(false),
  isPrequisite: z.boolean().default(true),
});

/** "Take X of the following..." rule */
export const MinimumOfNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("MINIMUM_OF"),
  count: z.number(),
  children: z.lazy(() => z.array(RequisiteZodSchema)),
});

/** Dynamic search for courses */
export const QueryNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("QUERY"),
  minCount: z.number().optional(),
  minCredits: z.number().optional(),
  department: z.string().optional(),
  sbc: z.string().optional(),
  minNumber: z.number().optional(),
  maxNumber: z.number().optional(),
  exclusions: z.array(z.string()).optional(),
});

/** Check against student's academic record */
export const AttributeNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("ATTRIBUTE"),
  attribute: z.enum(["GPA", "CREDITS", "MAJOR", "STANDING"]),
  value: z.union([z.number(), z.string()]),
  comparison: z.nativeEnum(ComparisonOps),
});

/** Context for evaluation (prerequisite vs. corequisite) */
export const ContextNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("CONTEXT"),
  context: z.enum(["PREREQUISITE", "COREQUISITE"]),
  child: z.lazy(() => RequisiteZodSchema),
});

/** Applies a constraint, like a minimum grade */
export const ConstraintNodeZodSchema = BaseRequisiteZodSchema.extend({
  type: z.literal("CONSTRAINT"),
  minGrade: z.string(),
  child: z.lazy(() => RequisiteZodSchema),
});

export type AndNode = z.infer<typeof AndNodeZodSchema>;
export type OrNode = z.infer<typeof OrNodeZodSchema>;
export type NotNode = z.infer<typeof NotNodeZodSchema>;
export type CourseNode = z.infer<typeof CourseNodeZodSchema>;
export type MinimumOfNode = z.infer<typeof MinimumOfNodeZodSchema>;
export type QueryNode = z.infer<typeof QueryNodeZodSchema>;
export type AttributeNode = z.infer<typeof AttributeNodeZodSchema>;
export type ContextNode = z.infer<typeof ContextNodeZodSchema>;
export type ConstraintNode = z.infer<typeof ConstraintNodeZodSchema>;

export type Requisite =
  | AndNode
  | OrNode
  | NotNode
  | CourseNode
  | MinimumOfNode
  | QueryNode
  | AttributeNode
  | ContextNode
  | ConstraintNode;

export { RequisiteZodSchema };

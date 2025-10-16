import { Schema, model } from "mongoose";
import { ComparisonOps } from "@/types/enums";

// Base schema for any node in the AST. It's not used directly but helps structure the recursive definition.
// Discriminator queries use the "type" field for node type identification
// EMBEDDED SCHEMA
const RequisiteSchema = new Schema({}, { _id: false, discriminatorKey: "type" });

// Self-referential definition for recursive structures like AND/OR/NOT nodes.
RequisiteSchema.add({
  children: [RequisiteSchema],
  child: RequisiteSchema,
});

// Defines a logical AND or OR operation.
export const AndOrNodeSchema = new Schema(
  {
    children: { type: [RequisiteSchema], required: true },
  },
  { _id: false },
);

// Defines a logical NOT operation.
export const NotNodeSchema = new Schema(
  {
    child: { type: RequisiteSchema, required: true },
  },
  { _id: false },
);

// Represents a requirement for a specific course.
export const CourseNodeSchema = new Schema(
  {
    courseId: { type: String, required: true },
    credits: Schema.Types.Mixed, // Can be a number or a [number, number] tuple
  },
  { _id: false },
);

// Represents a "Take X of the following..." rule.
export const MinimumOfNodeSchema = new Schema(
  {
    count: { type: Number, required: true },
    children: { type: [RequisiteSchema], required: true },
  },
  { _id: false },
);

// Represents a dynamic search for courses.
export const QueryNodeSchema = new Schema(
  {
    minCount: Number,
    minCredits: Number,
    department: String,
    sbc: String,
    minNumber: Number,
    maxNumber: Number,
    exclusions: [String],
  },
  { _id: false },
);

// Represents a check against a student's academic record.
export const AttributeNodeSchema = new Schema(
  {
    attribute: { type: String, enum: ["GPA", "CREDITS", "MAJOR", "STANDING"], required: true },
    value: { type: Schema.Types.Mixed, required: true }, // Can be number or string
    comparison: { type: String, enum: Object.values(ComparisonOps), required: true },
  },
  { _id: false },
);

// Provides context for evaluation (prerequisite vs. corequisite).
export const ContextNodeSchema = new Schema(
  {
    context: { type: String, enum: ["PREREQUISITE", "COREQUISITE"], required: true },
    child: { type: RequisiteSchema, required: true },
  },
  { _id: false },
);

// Applies a constraint, like a minimum grade.
export const ConstraintNodeSchema = new Schema(
  {
    minGrade: { type: String, required: true },
    child: { type: RequisiteSchema, required: true },
  },
  { _id: false },
);

// Add the specific node schemas as discriminators to the base RequisiteSchema.
const RequisiteModel = model("Requisite", RequisiteSchema);
RequisiteSchema.discriminator("AND", AndOrNodeSchema);
RequisiteSchema.discriminator("OR", AndOrNodeSchema);
RequisiteSchema.discriminator("NOT", NotNodeSchema);
RequisiteSchema.discriminator("COURSE", CourseNodeSchema);
RequisiteSchema.discriminator("MINIMUM_OF", MinimumOfNodeSchema);
RequisiteSchema.discriminator("QUERY", QueryNodeSchema);
RequisiteSchema.discriminator("ATTRIBUTE", AttributeNodeSchema);
RequisiteSchema.discriminator("CONTEXT", ContextNodeSchema);
RequisiteSchema.discriminator("CONSTRAINT", ConstraintNodeSchema);

export { RequisiteModel as Requisite, RequisiteSchema };

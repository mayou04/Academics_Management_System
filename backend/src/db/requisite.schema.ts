import { Schema, model } from "mongoose";
import { ComparisonOps } from "@shared/_legacy";
import { gradesTable } from "@shared/grades";

// Base schema for any node in the AST. It's not used directly but helps structure the recursive definition.
// Discriminator queries use the "type" field for node type identification
// EMBEDDED SCHEMA
const RequisiteSchema = new Schema(
  {
    description: { type: String }, // Optional custom description for this requirement
  },
  { discriminatorKey: "type" },
);

// Self-referential definition for recursive structures like AND/OR/NOT nodes.
RequisiteSchema.add({
  children: [RequisiteSchema],
  child: RequisiteSchema,
});

// Defines a logical AND or OR operation.
export const AndOrNodeSchema = new Schema({
  children: { type: [RequisiteSchema], required: true },
});

// Defines a logical NOT operation.
export const NotNodeSchema = new Schema({
  child: { type: RequisiteSchema, required: true },
});

// Represents a requirement for a specific course.
export const CourseNodeSchema = new Schema({
  courseId: { type: String, required: true },
  credits: Schema.Types.Mixed, // Can be a number or a [number, number] tuple
  isCorequisite: { type: Boolean, default: false }, // New field to indicate corequisite status
  isPrequisite: { type: Boolean, default: true }, // New field to indicate prerequisite status
});

// Represents a "Take X of the following..." rule.
export const MinimumOfNodeSchema = new Schema({
  count: { type: Number, required: true },
  children: { type: [RequisiteSchema], required: true },
});

// Represents a dynamic search for courses.
export const QueryNodeSchema = new Schema({
  minCount: Number,
  minCredits: Number,
  department: String,
  sbc: String,
  minNumber: Number,
  maxNumber: Number,
  exclusions: [String],
});

// Represents a check against a student's academic record.
export const AttributeNodeSchema = new Schema({
  attribute: { type: String, enum: ["GPA", "CREDITS", "MAJOR", "STANDING"], required: true },
  value: { type: Schema.Types.Mixed, required: true }, // Can be number or string
  comparison: { type: String, enum: Object.values(ComparisonOps), required: true },
});

// Provides context for evaluation (prerequisite vs. corequisite).
export const ContextNodeSchema = new Schema({
  context: { type: String, enum: ["PREREQUISITE", "COREQUISITE"], required: true },
  child: { type: RequisiteSchema, required: true },
});

// Applies a constraint, like a minimum grade.
export const ConstraintNodeSchema = new Schema({
  minGrade: { type: String, enum: Object.keys(gradesTable), required: true },
  child: { type: RequisiteSchema, required: true },
});

// Create the model first
const RequisiteModel = model("Requisite", RequisiteSchema);

// Add the specific node schemas as discriminators to the base RequisiteSchema.
RequisiteModel.discriminator("AND", AndOrNodeSchema);
RequisiteModel.discriminator("OR", AndOrNodeSchema);
RequisiteModel.discriminator("NOT", NotNodeSchema);
RequisiteModel.discriminator("COURSE", CourseNodeSchema);
RequisiteModel.discriminator("MINIMUM_OF", MinimumOfNodeSchema);
RequisiteModel.discriminator("QUERY", QueryNodeSchema);
RequisiteModel.discriminator("ATTRIBUTE", AttributeNodeSchema);
RequisiteModel.discriminator("CONTEXT", ContextNodeSchema);
RequisiteModel.discriminator("CONSTRAINT", ConstraintNodeSchema);

export { RequisiteModel, RequisiteSchema };

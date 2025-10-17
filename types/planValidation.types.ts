import { z } from "./zod-setup";
import { RequisiteZodSchema } from "./requisite.types";

export const RequirementStatusZodSchema = z.object({
  description: z.string(),
  requirement: RequisiteZodSchema,
  isSatisfied: z.boolean(),
  satisfyingCourses: z.array(z.string()),
});

export const DegreeAuditResultZodSchema = z.object({
  projectedGpa: z.number(),
  projectedCredits: z.number(),
  requirementResults: z.array(RequirementStatusZodSchema),
});

export const PlanValidationResultZodSchema = z.object({
  isValid: z.boolean(),
  errors: z.array(z.string()),
  degreeAuditResult: DegreeAuditResultZodSchema,
  nonContributingCourses: z.array(z.string()),
});

export type RequirementStatus = z.infer<typeof RequirementStatusZodSchema>;
export type DegreeAuditResult = z.infer<typeof DegreeAuditResultZodSchema>;
export type PlanValidationResult = z.infer<typeof PlanValidationResultZodSchema>;

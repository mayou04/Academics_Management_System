import { Schema, model } from "mongoose";
import { schemaOptions } from "@/schemas/common";

// PRIMARY INDEX: _id (ObjectId) - auto-generated
// SECONDARY INDICES: (section, student), student (for permission lookups)
const CoursePermissionSchema = new Schema(
  {
    section: { type: Number, ref: "CourseSection", required: true },
    student: { type: Schema.Types.ObjectId, ref: "User", required: true },
    conflictingSection: { type: Number, ref: "CourseSection" },
    approvals: { type: Map, of: Boolean, default: {} },
  },
  schemaOptions,
);

export const CoursePermission = model("CoursePermission", CoursePermissionSchema);

import { Schema, model, InferSchemaType } from "mongoose";
import { schemaOptions } from "@/schemas/common";

const CoursePermissionSchema = new Schema({
  section: { type: Number, ref: "CourseSection", required: true },
  student: { type: Schema.Types.ObjectId, ref: "User", required: true },
  // Key: User ID of approver, Value: Boolean for approval status
  approvals: { type: Map, of: Boolean, default: {} },
}, schemaOptions);

export const CoursePermission = model("CoursePermission", CoursePermissionSchema);
/**
 * Common Mongoose schema options.
 * - Adds `createdAt` and `updatedAt` timestamps.
 * - Enables virtuals for `toJSON` and `toObject` transformations.
 * - Removes `_id` and `__v` from the output, replacing `_id` with a virtual `id`.
 */
export const schemaOptions = {
  timestamps: true,
  toJSON: {
    virtuals: true,
    transform: (_: any, ret: any) => {
      delete ret._id;
      delete ret.__v;
    },
  },
  toObject: {
    virtuals: true,
  },
};
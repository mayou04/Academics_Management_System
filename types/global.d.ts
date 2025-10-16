declare module "eslint-plugin-node";
declare module "eslint-plugin-jsx-a11y";
declare module "pdf-parse";
declare module "multer";

// Extend Express Request type when using multer
declare namespace Express {
  interface Request {
    file?: {
      /** File buffer when using memoryStorage */
      buffer: Buffer;
      /** Original filename */
      originalname?: string;
      /** Mime type */
      mimetype?: string;
      /** File size in bytes */
      size?: number;
    };
  }
}

/**
 * TypeScript declarations for pdf-parse library internal module.
 *
 * This file provides type definitions for the pdf-parse/lib/pdf-parse.js module
 * which is used by our backend schedule parsing service to extract text from
 * uploaded PDF files containing course schedules.
 *
 * The pdf-parse library doesn't provide complete TypeScript definitions for
 * this internal path, so we declare them here to enable type-safe usage
 * in our schedule.service.ts file.
 */
declare module "pdf-parse/lib/pdf-parse.js" {
  import type { Buffer } from "node:buffer";

  /** Result object returned by the pdf-parse function */
  interface PDFParseResult {
    /** Number of pages in the PDF document */
    numpages: number;
    /** Number of pages rendered during parsing */
    numrender: number;
    /** PDF metadata and document information */
    info: Record<string, unknown>;
    /** Raw PDF metadata object */
    metadata: any;
    /** PDF version string */
    version: string;
    /** Extracted text content from the PDF */
    text: string;
  }

  /**
   * Parse a PDF buffer and extract text content and metadata
   * @param buffer - PDF file as a Buffer
   * @returns Promise resolving to parsed PDF data
   */
  function pdfParse(buffer: Buffer): Promise<PDFParseResult>;
  export default pdfParse;
}

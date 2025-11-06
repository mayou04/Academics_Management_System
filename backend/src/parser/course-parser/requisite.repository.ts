import { RequisiteModel } from "@/db/requisite.schema";
import type { Requisite } from "@app-types";
import type { Document, Schema } from "mongoose";

// Define the return type for saved requisite nodes
type SavedRequisiteNode = Document & Requisite & { _id: string };

/**
 * @deprecated Should never use this function because we never actually save to that collection
 * Creates and saves a requisite node tree to the database as a single document.
 * The entire tree structure (including all nested children) is stored as embedded
 * subdocuments in one MongoDB document. This is efficient since prerequisite trees
 * are always queried as complete units, never individually.
 *
 * @param node - The requisite node tree (could be AND, OR, COURSE, MINIMUM_OF, etc.)
 * @returns Promise<SavedRequisiteNode> - The saved root node with all children embedded
 */
async function createRequisiteNode(node: Requisite): Promise<Schema.Types.ObjectId> {
  const savedNode = new RequisiteModel(node);
  await savedNode.save();
  return savedNode.id;
}

/**
 * Retrieves a complete requisite tree from the database.
 * Since the entire tree is stored as embedded subdocuments in a single document,
 * no population is needed - everything is already included.
 *
 * @param rootId - The MongoDB ObjectId of the requisite document
 * @returns Promise<SavedRequisiteNode | null> - The complete requisite tree
 */
async function getRequisiteTree(rootId: string): Promise<SavedRequisiteNode | null> {
  try {
    // Simple findById - no populate needed since children are embedded
    const rootNode = (await RequisiteModel.findById(rootId)) as SavedRequisiteNode | null;
    return rootNode;
  } catch (error) {
    console.error(`Error retrieving requisite tree for ID ${rootId}:`, error);
    return null;
  }
}

export { createRequisiteNode, getRequisiteTree, type SavedRequisiteNode };

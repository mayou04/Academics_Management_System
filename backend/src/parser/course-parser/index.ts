import nearley from "nearley";
import grammar from "./new_prereq";
import { selectBestParseResult, createLogicalNode } from "./parser.service";
import { Requisite } from "@app-types";

export { createLogicalNode };

export function parseRequisite(input: string): Requisite | null {
  if (!input || !input.trim()) return null;
  try {
    const parser = new nearley.Parser(nearley.Grammar.fromCompiled(grammar));
    parser.feed(input.trim());
    const result = selectBestParseResult(parser.results);
    return result.ast;
  } catch (e) {
    // console.warn(`Failed to parse requisite string: "${input}"`, e);
    return null;
  }
}

export function setRequisiteFlags(node: Requisite, isPrereq: boolean, isCoreq: boolean): void {
  if (!node) return;

  switch (node.type) {
    case "COURSE":
      node.isPrerequisite = isPrereq;
      node.isCorequisite = isCoreq;
      break;
    case "AND":
    case "OR":
    case "MINIMUM_OF":
      if (node.children) {
        node.children.forEach((child) => setRequisiteFlags(child, isPrereq, isCoreq));
      }
      break;
    case "NOT":
    case "CONSTRAINT":
    case "CONTEXT":
      if (node.child) {
        setRequisiteFlags(node.child, isPrereq, isCoreq);
      }
      break;
    // QUERY and ATTRIBUTE do not contain nested nodes or course flags
  }
}

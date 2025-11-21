import { getAdvisorRequests, updateProgramDeclarationApproval, type AdvisorRequest } from "./advisor.repository";

/**
 * Get all pending program declaration requests for an advisor
 */
export async function fetchAdvisorRequests(advisorId: string): Promise<AdvisorRequest[]> {
  return await getAdvisorRequests(advisorId);
}

/**
 * Handle approval/rejection of a program declaration request
 */
export async function handleRequestApproval(
  requestId: string,
  requestType: "programDeclaration",
  advisorId: string,
  approved: boolean,
): Promise<void> {
  if (requestType !== "programDeclaration") {
    throw new Error(`Unsupported request type: ${requestType}`);
  }
  await updateProgramDeclarationApproval(requestId, advisorId, approved);
}
// AdvisorRequest now uses clean DTOs (no _id, no union types)

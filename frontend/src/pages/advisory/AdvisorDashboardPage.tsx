import { useAutoApiResource, useManualApiResource } from "@/hooks/api";
import { RequestCard } from "@/components/RequestCard";
import { Loader2, FileText } from "lucide-react";
import { toast } from "sonner";
import type { RequestTypes } from "@/config/requestTypes";

const AdvisorRequestsPage = () => {
  // Fetch all advisor requests (program declarations only for now)
  const {
    data: requestsResponse,
    loading: isLoading,
    error,
    fetchNow: refetch,
  } = useAutoApiResource<RequestTypes[]>("/advisor/requests");

  const requests = requestsResponse || [];

  // Approval/rejection handlers
  const { fetchNow: approveRequest, loading: isApproving } = useManualApiResource<{
    success: boolean;
    message: string;
  }>();

  const { fetchNow: rejectRequest, loading: isRejecting } = useManualApiResource<{
    success: boolean;
    message: string;
  }>();

  const handleApprove = async (requestId: string) => {
    try {
      await approveRequest(`/advisor/requests/${requestId}/approve`, {
        method: "POST",
      });
      toast.success("Request approved");
      // Refetch to update the list
      await refetch();
    } catch (error) {
      toast.error("Failed to approve request");
      console.error("Error approving request:", error);
    }
  };

  const handleReject = async (requestId: string) => {
    try {
      await rejectRequest(`/advisor/requests/${requestId}/reject`, {
        method: "POST",
      });
      toast.success("Request rejected");
      // Refetch to update the list
      await refetch();
    } catch (error) {
      toast.error("Failed to reject request");
      console.error("Error rejecting request:", error);
    }
  };

  if (isLoading) {
    return (
      <div className="flex items-center justify-center h-96">
        <Loader2 className="w-8 h-8 animate-spin text-primary" />
      </div>
    );
  }

  if (error) {
    return <div className="p-4 bg-destructive/10 text-destructive rounded-lg">Error loading requests: {error}</div>;
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold">Advisor Requests</h1>
        <p className="text-muted-foreground">Review and approve pending program declaration requests</p>
      </div>

      {requests.length > 0 ? (
        <div className="grid gap-4">
          {requests.map((request) => (
            <RequestCard
              key={request._id}
              request={request}
              onApprove={handleApprove}
              onReject={handleReject}
              isLoading={isApproving || isRejecting}
            />
          ))}
        </div>
      ) : (
        <div className="flex flex-col items-center justify-center h-64 text-center">
          <FileText className="w-12 h-12 text-muted-foreground mb-4" />
          <p className="text-lg font-medium">No pending requests</p>
          <p className="text-sm text-muted-foreground">All requests have been processed</p>
        </div>
      )}
    </div>
  );
};

export default AdvisorRequestsPage;

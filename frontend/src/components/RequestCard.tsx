import { Card, CardHeader, CardTitle, CardDescription, CardContent, CardFooter } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Check, X, User } from "lucide-react";
import type { RequestTypes } from "@/config/requestTypes";
import { requestTypeRegistry } from "@/config/requestTypes";

interface RequestCardProps {
  request: RequestTypes;
  onApprove: (requestId: string) => void;
  onReject: (requestId: string) => void;
  isLoading?: boolean;
}

/**
 * Generic request card component that works polymorphically with all request types
 * Uses the request type registry to determine how to display each request
 */
export function RequestCard({ request, onApprove, onReject, isLoading }: RequestCardProps) {
  // Get the configuration for this request type from the registry
  const config = requestTypeRegistry[request.requestType];

  // Extract display data using the config functions
  const title = config.getTitle(request);
  const description = config.getDescription(request);
  const studentInfo = config.getStudentInfo(request);
  const details = config.getDetails(request);

  return (
    <Card>
      <CardHeader>
        <div className="flex items-start justify-between">
          <div className="flex-1">
            <div className="flex items-center gap-2 mb-1">
              <Badge variant={config.badgeVariant}>{config.label}</Badge>
              {request.createdAt && (
                <span className="text-xs text-muted-foreground">
                  {new Date(request.createdAt).toLocaleDateString()}
                </span>
              )}
            </div>
            <CardTitle className="text-lg">{title}</CardTitle>
          </div>
        </div>
        <CardDescription>{description}</CardDescription>
      </CardHeader>

      <CardContent className="space-y-4">
        {/* Student Information */}
        {studentInfo && (
          <div className="bg-muted/50 rounded-lg p-3">
            <div className="flex items-start gap-2">
              <User className="w-4 h-4 mt-1 text-muted-foreground" />
              <div className="flex-1">
                <div className="font-medium text-sm">{studentInfo.name}</div>
                <div className="text-xs text-muted-foreground">{studentInfo.email}</div>
                {studentInfo.sbuId && <div className="text-xs text-muted-foreground">SBU ID: {studentInfo.sbuId}</div>}
              </div>
            </div>
          </div>
        )}

        {/* Additional Details */}
        {details.length > 0 && (
          <div className="grid grid-cols-2 gap-2 text-sm">
            {details.map((detail, index) => (
              <div key={index}>
                <div className="font-medium text-muted-foreground">{detail.label}</div>
                <div>{detail.value}</div>
              </div>
            ))}
          </div>
        )}
      </CardContent>

      <CardFooter className="flex justify-end gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={() => onReject(request._id)}
          disabled={isLoading}
          className="border border-input"
        >
          <X className="w-4 h-4 mr-1" />
          Reject
        </Button>
        <Button size="sm" onClick={() => onApprove(request._id)} disabled={isLoading} className="border border-primary">
          <Check className="w-4 h-4 mr-1" />
          Approve
        </Button>
      </CardFooter>
    </Card>
  );
}

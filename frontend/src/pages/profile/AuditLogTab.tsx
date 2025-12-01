import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import type { User as IUser } from "@app-types";
import { FileText, UserCheck, Clock } from "lucide-react";
import { useAutoApiResource } from "@/hooks/api";
import { ApiResponse } from "@shared/apiResponse";
import { useEffect } from "react";

interface AuditLogTabProps {
  user: IUser;
  refreshKey?: number;
}

interface AuditEntry {
  action: string;
  field: string;
  previousValue?: unknown;
  newValue?: unknown;
  timestamp: string;
  performedBy: string;
  role: string;
  note?: string;
}

const AuditLogTab = ({ user, refreshKey = 0 }: AuditLogTabProps) => {
  // Fetch fresh user data with audit log
  const apiEndpoint = user?.SBU_ID ? `/users/${user.SBU_ID}` : null;
  const { data: userResponse, fetchNow } = useAutoApiResource<ApiResponse<IUser>>(apiEndpoint);
  const freshUser = userResponse?.success && userResponse.data ? userResponse.data : user;

  // Only students have auditLog in their academicRecord
  const isStudent = "role" in freshUser && freshUser.role === "Student";

  // Access auditLog from academicRecord
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const academicRecord = (freshUser as any).academicRecord;
  const auditEntries: AuditEntry[] =
    isStudent && academicRecord && Array.isArray(academicRecord.auditLog) ? academicRecord.auditLog : [];

  // Refetch when refreshKey changes
  useEffect(() => {
    if (refreshKey > 0 && fetchNow) {
      fetchNow();
    }
  }, [refreshKey, fetchNow]);

  if (!isStudent) {
    return (
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Audit Log</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>Audit log is only available for students.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!auditEntries.length) {
    return (
      <Card className="mb-6">
        <CardHeader>
          <CardTitle>Audit Log</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="text-center py-8 text-muted-foreground">
            <p>No audit log entries available.</p>
          </div>
        </CardContent>
      </Card>
    );
  }

  const formatTimestamp = (timestamp: string) => {
    const date = new Date(timestamp);
    return date.toLocaleString("en-US", {
      year: "numeric",
      month: "short",
      day: "numeric",
      hour: "2-digit",
      minute: "2-digit",
    });
  };

  return (
    <div className="space-y-6">
      <Card>
        <CardHeader>
          <CardTitle>Audit Log</CardTitle>
          <CardDescription>Complete history of academic record changes and administrative actions</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="space-y-4">
            {auditEntries.length === 0 ? (
              <div className="text-center py-8 text-muted-foreground">
                <p>No audit log entries found.</p>
              </div>
            ) : (
              <div className="relative">
                {/* Timeline line */}
                <div className="absolute left-[21px] top-0 bottom-0 w-0.5 bg-border" />

                {auditEntries.map((entry, idx) => (
                  <div key={idx} className="relative pl-12 pb-6 last:pb-0">
                    {/* Timeline dot */}
                    <div className="absolute left-0 top-1 w-11 h-11 rounded-full border-4 border-background bg-card flex items-center justify-center shadow-sm">
                      <FileText className="h-5 w-5" />
                    </div>

                    <Card className="hover:shadow-md transition-shadow">
                      <CardContent className="pt-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <h4 className="font-semibold text-lg">{entry.action}</h4>
                            <p className="text-sm text-muted-foreground mt-1">
                              <strong>Field:</strong> {entry.field}
                              <br />
                              <strong>Previous:</strong> {JSON.stringify(entry.previousValue)}
                              <br />
                              <strong>New:</strong> {JSON.stringify(entry.newValue)}
                              <br />
                              <strong>Role:</strong> {entry.role}
                            </p>
                            {entry.note && (
                              <div className="mt-2 p-2 bg-muted rounded-md">
                                <p className="text-sm italic">Note: {entry.note}</p>
                              </div>
                            )}
                          </div>
                        </div>
                        <div className="flex items-center gap-4 text-xs text-muted-foreground mt-3 pt-3 border-t">
                          <div className="flex items-center gap-1">
                            <Clock className="h-3 w-3" />
                            <span>{formatTimestamp(entry.timestamp)}</span>
                          </div>
                          <div className="flex items-center gap-1">
                            <UserCheck className="h-3 w-3" />
                            <span>By: {entry.performedBy}</span>
                          </div>
                        </div>
                      </CardContent>
                    </Card>
                  </div>
                ))}
              </div>
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AuditLogTab;

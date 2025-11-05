import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { User as IUser } from "@app-types";
import { FileText, UserCheck, BookOpen, AlertTriangle, Clock } from "lucide-react";

interface AuditLogTabProps {
  user: IUser;
}

interface AuditEntry {
  action: string;
  field: string;
  previousValue?: any;
  newValue?: any;
  timestamp: string;
  performedBy: string;
  role: string;
  note?: string;
}

const AuditLogTab = ({ user }: AuditLogTabProps) => {
  // Only students have auditLog
  const isStudent = user.role === "Student";
  const auditEntries: AuditEntry[] = isStudent && Array.isArray(user.auditLog) ? user.auditLog : [];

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

  const getCategoryIcon = (category: string) => {
    switch (category) {
      case "academic":
        return <BookOpen className="h-5 w-5" />;
      case "enrollment":
        return <UserCheck className="h-5 w-5" />;
      case "administrative":
        return <AlertTriangle className="h-5 w-5" />;
      case "grade":
        return <FileText className="h-5 w-5" />;
      default:
        return <Clock className="h-5 w-5" />;
    }
  };

  const getCategoryBadge = (category: string) => {
    const colors: Record<string, string> = {
      academic: "bg-blue-100 text-blue-800 border-blue-300",
      enrollment: "bg-green-100 text-green-800 border-green-300",
      administrative: "bg-orange-100 text-orange-800 border-orange-300",
      grade: "bg-purple-100 text-purple-800 border-purple-300",
    };
    return (
      <Badge variant="outline" className={colors[category] || "bg-gray-100 text-gray-800 border-gray-300"}>
        {category.charAt(0).toUpperCase() + category.slice(1)}
      </Badge>
    );
  };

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

      {/* Legend */}
      <Card>
        <CardHeader>
          <CardTitle className="text-sm">Legend</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
            <div className="flex items-center gap-2">
              <BookOpen className="h-4 w-4 text-blue-600" />
              <span className="text-sm">Academic</span>
            </div>
            <div className="flex items-center gap-2">
              <UserCheck className="h-4 w-4 text-green-600" />
              <span className="text-sm">Enrollment</span>
            </div>
            <div className="flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-600" />
              <span className="text-sm">Administrative</span>
            </div>
            <div className="flex items-center gap-2">
              <FileText className="h-4 w-4 text-purple-600" />
              <span className="text-sm">Grade</span>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default AuditLogTab;

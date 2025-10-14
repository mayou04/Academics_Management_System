import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { IUser } from "@/types/user";
import { FileText, UserCheck, BookOpen, AlertTriangle, Clock } from "lucide-react";

interface AuditLogTabProps {
  user: IUser;
}

interface AuditEntry {
  id: string;
  action: string;
  category: "academic" | "enrollment" | "administrative" | "grade";
  performedBy: string;
  timestamp: string;
  details: string;
  note?: string;
}

const AuditLogTab = ({ user }: AuditLogTabProps) => {
  // Sample audit log entries - will be populated from backend
  const auditEntries: AuditEntry[] = [
    {
      id: "1",
      action: "Enrolled in courses",
      category: "enrollment",
      performedBy: "Martin You",
      timestamp: "2025-08-20T10:30:00Z",
      details: "Enrolled in CSE 316, CSE 320, CSE 416, AMS 310 for Fall 2025",
    },
    {
      id: "2",
      action: "Time conflict waived",
      category: "administrative",
      performedBy: "Kevin Kamper",
      timestamp: "2025-08-15T14:20:00Z",
      details: "Waived time conflict between CSE 320 and AMS 310",
      note: "Required courses for double major with no alternative sections available",
    },
    {
      id: "3",
      action: "Academic hold placed",
      category: "administrative",
      performedBy: "Kevin Kamper",
      timestamp: "2025-09-01T09:00:00Z",
      details: "Academic advising hold placed",
      note: "Student needs to complete degree planning session before Spring 2026 registration",
    },
    {
      id: "4",
      action: "Grades posted",
      category: "grade",
      performedBy: "Registrar",
      timestamp: "2024-05-20T17:00:00Z",
      details: "Final grades posted for Spring 2024 semester",
    },
    {
      id: "5",
      action: "Program declared",
      category: "academic",
      performedBy: "Martin You",
      timestamp: "2022-09-15T11:45:00Z",
      details: "Declared double major in Computer Science (BS) and Applied Mathematics (BS)",
    },
    {
      id: "6",
      action: "Minor planned",
      category: "academic",
      performedBy: "Martin You",
      timestamp: "2024-08-25T13:15:00Z",
      details: "Added Mathematics (MAT) as planned minor",
    },
  ];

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

                {auditEntries.map((entry) => (
                  <div key={entry.id} className="relative pl-12 pb-6 last:pb-0">
                    {/* Timeline dot */}
                    <div className="absolute left-0 top-1 w-11 h-11 rounded-full border-4 border-background bg-card flex items-center justify-center shadow-sm">
                      {getCategoryIcon(entry.category)}
                    </div>

                    <Card className="hover:shadow-md transition-shadow">
                      <CardContent className="pt-4">
                        <div className="flex items-start justify-between mb-2">
                          <div className="flex-1">
                            <h4 className="font-semibold text-lg">{entry.action}</h4>
                            <p className="text-sm text-muted-foreground mt-1">{entry.details}</p>
                            {entry.note && (
                              <div className="mt-2 p-2 bg-muted rounded-md">
                                <p className="text-sm italic">Note: {entry.note}</p>
                              </div>
                            )}
                          </div>
                          <div className="ml-4">{getCategoryBadge(entry.category)}</div>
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

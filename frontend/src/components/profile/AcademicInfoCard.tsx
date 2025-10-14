import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { type IUser } from "@/types/user";
import { AlertTriangle, Shield } from "lucide-react";

interface AcademicInfoCardProps {
  user?: IUser;
  isLoading?: boolean;
}

const InfoRow = ({ label, value }: { label: string; value: React.ReactNode }) => (
  <div className="flex justify-between py-1.5">
    <p className="text-sm font-medium text-muted-foreground">{label}</p>
    <p className="text-sm text-right">{value || "N/A"}</p>
  </div>
);

const AcademicInfoCard = ({ user: propUser, isLoading }: AcademicInfoCardProps) => {
  const { user: authUser } = useAuth();
  // Prefer propUser, fallback to authUser, cast as IUser since we need academicRecord
  const user = (propUser || authUser) as IUser | undefined;

  if (isLoading) {
    return (
      <Card className="h-full">
        <CardHeader>
          <CardTitle>Academic Information</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="space-y-3">
            {[...Array(7)].map((_, index) => (
              <div key={index} className="flex justify-between py-1.5">
                <Skeleton className="h-5 w-1/3" />
                <Skeleton className="h-5 w-1/2" />
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    );
  }

  if (!user) {
    return (
      <Card>
        <CardHeader>
          <CardTitle>Academic Information</CardTitle>
        </CardHeader>
        <CardContent>
          <p>User not found.</p>
        </CardContent>
      </Card>
    );
  }

  return (
    <Card className="h-full">
      <CardHeader>
        <CardTitle>Academic Information</CardTitle>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          {/* Programs */}
          <div>
            <h3 className="text-sm font-semibold mb-2">Declared Programs</h3>
            <div className="space-y-1">
              {user.academicRecord?.programs && user.academicRecord.programs.length > 0 ? (
                user.academicRecord.programs.map((program: { _id: string; type: string; name: string }) => (
                  <div key={program._id} className="flex items-center gap-2">
                    <Badge variant="secondary">
                      {program.type === "major" ? "Major" : program.type === "minor" ? "Minor" : program.type}
                    </Badge>
                    <span className="text-sm">{program.name}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm text-muted-foreground">No declared programs</p>
              )}
            </div>
          </div>

          {/* Academic Standing */}
          <div className="space-y-1">
            <InfoRow label="Class Standing" value={user.academicRecord?.standing || "N/A"} />
            <InfoRow label="Cumulative GPA" value={user.academicRecord?.cumulativeGpa?.toFixed(2) || "N/A"} />
            <InfoRow label="Cumulative Credits" value={user.academicRecord?.cumulativeCredits || "N/A"} />
            <InfoRow label="Expected Graduation" value={user.academicRecord?.graduationTerm || "N/A"} />
          </div>

          {/* Account Holds */}
          {user.academicRecord?.accountHolds && user.academicRecord.accountHolds.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <AlertTriangle className="h-4 w-4 text-yellow-600" />
                <h3 className="text-sm font-semibold">Account Holds</h3>
              </div>
              <div className="space-y-2">
                {user.academicRecord.accountHolds.map(
                  (hold: { _id: string; type: string; department: string; description: string }) => (
                    <div key={hold._id} className="rounded-md bg-yellow-50 p-2 border border-yellow-200">
                      <div className="flex items-center justify-between">
                        <Badge variant="outline" className="text-yellow-700 border-yellow-300">
                          {hold.type}
                        </Badge>
                        <span className="text-xs text-muted-foreground">{hold.department}</span>
                      </div>
                      <p className="text-sm mt-1">{hold.description}</p>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}

          {/* Waivers */}
          {user.academicRecord?.waivedTimeConflicts && user.academicRecord.waivedTimeConflicts.length > 0 && (
            <div>
              <div className="flex items-center gap-2 mb-2">
                <Shield className="h-4 w-4 text-blue-600" />
                <h3 className="text-sm font-semibold">Approved Waivers</h3>
              </div>
              <div className="space-y-2">
                {user.academicRecord.waivedTimeConflicts.map(
                  (waiver: { _id: string; type: string; description: string }) => (
                    <div key={waiver._id} className="rounded-md bg-blue-50 p-2 border border-blue-200">
                      <Badge variant="outline" className="text-blue-700 border-blue-300 mb-1">
                        {waiver.type}
                      </Badge>
                      <p className="text-sm">{waiver.description}</p>
                    </div>
                  ),
                )}
              </div>
            </div>
          )}
        </div>
      </CardContent>
    </Card>
  );
};

export default AcademicInfoCard;

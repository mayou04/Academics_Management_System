import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { type IUser } from "@/types/user";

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
  const user = propUser || authUser;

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
        <div className="space-y-1">
          <InfoRow label="College" value={(user as any).college} />
          <InfoRow label="Declared Major" value={user.major} />
          <InfoRow label="Declared Double Major" value={(user as any).doubleMajor} />
          <InfoRow label="Planned Majors" value={(user as any).plannedMajors?.join(", ")} />
          <InfoRow label="Planned Minors" value={(user as any).plannedMinors?.join(", ")} />
          <InfoRow label="Entry Term" value={(user as any).entryTerm} />
          <InfoRow label="Expected Graduation Term" value={user.graduationTerm} />
        </div>
      </CardContent>
    </Card>
  );
};

export default AcademicInfoCard;

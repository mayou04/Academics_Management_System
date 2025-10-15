import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { IUser } from "@/types/user";

interface HoldsCardProps {
  user: IUser;
}

const HoldsCard = ({ user }: HoldsCardProps) => {
  const holds = user.academicRecord?.accountHolds || [];

  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-lg font-semibold mb-4 text-text">Holds</h3>
      {holds.length === 0 ? (
        <div className="text-center py-8 text-muted-foreground">
          <p className="text-sm">No active holds</p>
        </div>
      ) : (
        <>
          <div className="space-y-3 mb-4">
            {holds.map((hold) => {
              const type = hold.type;
              const description = hold.description;
              const department = hold.department;
              const placedAt = hold.placedAt;
              let placedAtStr = "N/A";
              if (placedAt) {
                try {
                  placedAtStr = new Date(placedAt).toLocaleDateString();
                } catch {
                  placedAtStr = String(placedAt);
                }
              }
              return (
                <div key={hold._id} className="bg-danger text-text-onPrimary rounded-lg p-4 flex items-start gap-2">
                  <AlertTriangle className="w-5 h-5 flex-shrink-0 mt-0.5" />
                  <div className="flex-1">
                    <span className="font-bold block">{type}</span>
                    <div className="text-xs mt-1">{description}</div>
                    <div className="text-xs mt-1 opacity-80">
                      {department} • Placed {placedAtStr}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
          <div className="flex justify-center">
            <Button variant="secondary" className="bg-secondary-light text-text">
              HISTORY
            </Button>
          </div>
        </>
      )}
    </div>
  );
};

export default HoldsCard;

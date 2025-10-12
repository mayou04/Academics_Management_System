import { Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotificationsCard = () => {
  return (
    <div className="rounded-lg shadow p-6 h-full">
      <h3 className="text-lg font-semibold mb-4">Notifications</h3>
      <div className="border rounded-lg p-4 mb-4 flex items-start gap-2">
        <Info className="w-5 h-5 text-primary mt-1" />
        <div className="flex-1">
          <div className="font-bold">Time conflicts waived</div>
          <div className="text-xs text-muted-foreground">...</div>
          <Button size="sm" variant="ghost" className="mt-1">
            Detail
          </Button>
        </div>
        <button className="ml-auto p-1 rounded hover:bg-muted transition-colors">
          <X className="w-4 h-4" />
        </button>
      </div>
      <div className="flex justify-center">
        <Button variant="secondary">ALL NOTIFICATIONS</Button>
      </div>
    </div>
  );
};

export default NotificationsCard;

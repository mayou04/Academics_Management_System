import { Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotificationsCard = () => {
  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-lg font-semibold mb-4 text-text">Notifications</h3>
      <div className="border border-border rounded-lg p-4 mb-4 flex items-start gap-2">
        <Info className="w-5 h-5 text-text-light mt-1" />
        <div className="flex-1">
          <div className="font-bold text-text">Time conflicts waived</div>
          <div className="text-xs text-text-light">...</div>
          <Button size="sm" variant="outline" className="mt-2 border-border text-text">
            DETAIL
          </Button>
        </div>
        <button className="ml-auto p-1 rounded hover:bg-secondary-light transition-colors">
          <X className="w-4 h-4 text-text-light" />
        </button>
      </div>
      <div className="flex justify-center">
        <Button variant="secondary" className="bg-secondary-light text-text">
          ALL NOTIFICATIONS
        </Button>
      </div>
    </div>
  );
};

export default NotificationsCard;

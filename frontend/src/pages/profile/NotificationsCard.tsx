import { Info, X } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotificationsCard = () => {
  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-lg font-semibold mb-4 text-text">Notifications</h3>
      <div className="flex justify-center">
        <Button variant="outline" className="bg-secondary-light text-text">
          ALL NOTIFICATIONS
        </Button>
      </div>
    </div>
  );
};

export default NotificationsCard;

import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

const HoldsCard = () => {
  return (
    <div className="rounded-lg bg-background-card shadow-sm p-6 h-full">
      <h3 className="text-lg font-semibold mb-4 text-text">Holds</h3>
      <div className="bg-danger text-text-onPrimary rounded-lg p-4 mb-4 flex items-center gap-2">
        <AlertTriangle className="w-5 h-5" />
        <div>
          <span className="font-bold">Academic Advising Hold</span>
          <div className="text-xs">Document Needed</div>
        </div>
      </div>
      <div className="flex justify-center">
        <Button variant="secondary" className="bg-secondary-light text-text">
          HISTORY
        </Button>
      </div>
    </div>
  );
};

export default HoldsCard;

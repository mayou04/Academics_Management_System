import { AlertTriangle } from "lucide-react";
import { Button } from "@/components/ui/button";

const HoldsCard = () => {
  return (
    <div className="rounded-lg shadow p-6 h-full">
      <h3 className="text-lg font-semibold mb-4">Holds</h3>
      <div className="bg-destructive text-destructive-foreground rounded-lg p-4 mb-4 flex items-center gap-2">
        <AlertTriangle className="w-5 h-5" />
        <span className="font-bold">Academic Advising Hold</span>
        <span className="ml-2 text-xs">Document Needed</span>
      </div>
      <div className="flex justify-center">
        <Button variant="secondary">HISTORY</Button>
      </div>
    </div>
  );
};

export default HoldsCard;

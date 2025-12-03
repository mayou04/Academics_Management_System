import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useState } from "react";
// TP: Claude Sonnet 4.5 - Prompt: Generate a modal that allow student to ...
interface GPNCModalProps {
  isOpen: boolean;
  onClose: () => void;
  course: { department: string; number: number; name: string };
  entryId?: string; // Optional, not used in component
  currentGPNC?: string | null;
  onSubmit: (thresholdGrade: string | null) => Promise<void>;
}

export function GPNCModal({ isOpen, onClose, course, currentGPNC, onSubmit }: GPNCModalProps) {
  const [thresholdGrade, setThresholdGrade] = useState(currentGPNC || "");
  const [loading, setLoading] = useState(false);

  const grades = ["A", "A-", "B+", "B", "B-", "C+", "C", "C-", "D+", "D"];

  const handleSubmit = async () => {
    if (!thresholdGrade) return;

    setLoading(true);
    try {
      await onSubmit(thresholdGrade);
      onClose();
    } catch (error) {
      // Error handling is done in parent
    } finally {
      setLoading(false);
    }
  };

  const handleRemove = async () => {
    setLoading(true);
    try {
      await onSubmit(null);
      onClose();
    } catch (error) {
      // Error handling is done in parent
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={isOpen} onOpenChange={onClose}>
      <DialogContent className="sm:max-w-[550px] bg-white">
        <DialogHeader>
          <DialogTitle>
            GPNC Option - {course.department} {course.number}
          </DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <div className="text-sm text-gray-700">
            <p className="font-semibold mb-1">{course.name}</p>
          </div>

          <div className="bg-blue-50 p-4 rounded text-sm space-y-2">
            <p className="font-semibold">How GPNC Works:</p>
            <ul className="list-disc pl-5 space-y-1">
              <li>Choose your minimum acceptable grade threshold</li>
              <li>
                <strong>If you achieve this grade or higher:</strong> Letter grade appears on transcript and counts
                toward GPA
              </li>
              <li>
                <strong>If you achieve lower (but not F):</strong> "P" (Pass) appears on transcript, does NOT affect GPA
              </li>
              <li>
                <strong>If you fail:</strong> "NC" (No Credit) appears on transcript, does NOT affect GPA
              </li>
            </ul>
          </div>

          <div>
            <label className="block text-sm font-medium mb-2">Select Minimum Acceptable Grade:</label>
            <Select value={thresholdGrade} onValueChange={setThresholdGrade}>
              <SelectTrigger>
                <SelectValue placeholder="Choose threshold grade..." />
              </SelectTrigger>
              <SelectContent>
                {grades.map((grade) => (
                  <SelectItem key={grade} value={grade}>
                    {grade}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>

          <div className="bg-yellow-50 p-3 rounded text-sm space-y-1">
            <p>
              ⚠️ <strong>Important:</strong>
            </p>
            <ul className="list-disc pl-5 space-y-1">
              <li>You may only select GPNC for ONE course per term</li>
              <li>This election cannot be changed after the deadline (9th week)</li>
              <li>Instructors will not know which students selected GPNC</li>
            </ul>
          </div>

          <div className="flex gap-2 justify-end">
            <Button variant="outline" onClick={onClose} disabled={loading}>
              Cancel
            </Button>
            {currentGPNC && (
              <Button variant="destructive" onClick={handleRemove} disabled={loading}>
                {loading ? "Removing..." : "Remove GPNC"}
              </Button>
            )}
            <Button onClick={handleSubmit} disabled={!thresholdGrade || loading}>
              {loading ? "Saving..." : currentGPNC ? "Update GPNC" : "Confirm GPNC Selection"}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}

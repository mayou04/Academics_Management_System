import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { ShieldCheck, Trash2 } from "lucide-react";
import { apiFetch } from "@/lib/utils";
import type { CourseWaiver } from "@/types/degreeStatus";

interface WaiverManagementProps {
  studentSbuId: number;
  waivers: CourseWaiver[];
  onWaiverUpdate: () => void;
}

const WaiverManagement = ({ studentSbuId, waivers, onWaiverUpdate }: WaiverManagementProps) => {
  const [courseId, setCourseId] = useState("");
  const [credits, setCredits] = useState("3");
  const [grade, setGrade] = useState("P");
  const [description, setDescription] = useState("");
  const [note, setNote] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleWaiveCourse = async () => {
    if (!courseId.trim()) {
      alert("Please enter a course ID (e.g., CSE 214)");
      return;
    }

    setIsSubmitting(true);
    try {
      const response = (await apiFetch("/waivers/waive-course", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentSbuId,
          courseId: courseId.trim(),
          credits: parseInt(credits) || 3,
          grade: grade || "P",
          description: description || undefined,
          note: note || undefined,
        }),
      })) as Response;

      if (response.ok) {
        setCourseId("");
        setCredits("3");
        setGrade("P");
        setDescription("");
        setNote("");
        onWaiverUpdate();
      } else {
        const data = await response.json();
        alert(data.message || "Failed to waive course");
      }
    } catch (err) {
      console.error("Error waiving course:", err);
      alert("Error waiving course");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleUnwaiveCourse = async (waiverCourseId: string) => {
    if (!confirm(`Remove waiver for ${waiverCourseId}?`)) return;

    setIsSubmitting(true);
    try {
      const response = (await apiFetch("/waivers/unwaive-course", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentSbuId,
          courseId: waiverCourseId,
        }),
      })) as Response;

      if (response.ok) {
        onWaiverUpdate();
      } else {
        const data = await response.json();
        alert(data.message || "Failed to remove waiver");
      }
    } catch (err) {
      console.error("Error removing waiver:", err);
      alert("Error removing waiver");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <ShieldCheck className="h-5 w-5" />
          Course Requirement Waivers
        </CardTitle>
        <CardDescription>
          Registrars can waive course requirements. Waived courses count toward major credits but not GPA or university
          minimum credits.
        </CardDescription>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Existing Waivers */}
        {waivers.length > 0 && (
          <div className="space-y-2">
            <h4 className="text-sm font-semibold">Active Waivers</h4>
            {waivers.map((waiver) => (
              <div key={waiver._id} className="flex items-center justify-between p-3 border rounded-lg bg-blue-50">
                <div className="flex-1">
                  <p className="font-medium">{waiver.courseId}</p>
                  <p className="text-sm text-muted-foreground">{waiver.description}</p>
                  {waiver.note && <p className="text-xs text-muted-foreground mt-1">Note: {waiver.note}</p>}
                  <p className="text-xs text-muted-foreground mt-1">
                    {waiver.credits} credits · Grade: {waiver.grade || "P"}
                  </p>
                </div>
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={() => handleUnwaiveCourse(waiver.courseId!)}
                  disabled={isSubmitting}
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            ))}
          </div>
        )}

        {/* Add New Waiver */}
        <div className="space-y-4 border-t pt-4">
          <h4 className="text-sm font-semibold">Waive a Course Requirement</h4>

          <div className="grid grid-cols-2 gap-4">
            <div className="space-y-2">
              <Label htmlFor="courseId">Course ID</Label>
              <Input
                id="courseId"
                placeholder="CSE 214"
                value={courseId}
                onChange={(e) => setCourseId(e.target.value)}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="credits">Credits</Label>
              <Input id="credits" type="number" value={credits} onChange={(e) => setCredits(e.target.value)} />
            </div>
          </div>

          <div className="space-y-2">
            <Label htmlFor="grade">Grade (optional)</Label>
            <Input id="grade" placeholder="P" value={grade} onChange={(e) => setGrade(e.target.value)} />
          </div>

          <div className="space-y-2">
            <Label htmlFor="description">Description (optional)</Label>
            <Input
              id="description"
              placeholder="Waived due to..."
              value={description}
              onChange={(e) => setDescription(e.target.value)}
            />
          </div>

          <div className="space-y-2">
            <Label htmlFor="note">Note (optional)</Label>
            <Textarea
              id="note"
              placeholder="Additional notes..."
              value={note}
              onChange={(e) => setNote(e.target.value)}
            />
          </div>

          <Button onClick={handleWaiveCourse} disabled={isSubmitting || !courseId.trim()}>
            Waive Course
          </Button>
        </div>
      </CardContent>
    </Card>
  );
};

export default WaiverManagement;

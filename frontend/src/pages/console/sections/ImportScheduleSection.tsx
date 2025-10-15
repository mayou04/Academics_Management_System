import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

const availableTerms = [
  { value: "202509", label: "Fall 2025" },
  { value: "202501", label: "Spring 2025" },
  { value: "202408", label: "Summer 2024" },
  { value: "202401", label: "Spring 2024" },
];

export default function ImportScheduleSection() {
  const [semester, setSemester] = useState("");
  const [subjects, setSubjects] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>("");

  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFile(files[0]);
    setUploadStatus("");
  };

  const handleImport = async () => {
    if (!file || !semester) return;
    setUploadStatus("Uploading...");
    const fd = new FormData();
    fd.append("file", file);
    let url = `/api/schedule/import?semester=${semester}`;
    if (subjects.trim()) {
      url += `&subjects=${encodeURIComponent(subjects.trim())}`;
    }

    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 60000); // 60 second timeout

    try {
      console.log("Starting upload to:", url);
      console.log("File size:", file.size, "bytes");

      const resp = await fetch(url, {
        method: "POST",
        body: fd,
        signal: controller.signal,
      });

      clearTimeout(timeoutId);
      console.log("Response status:", resp.status);

      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${txt}`);
      }
      const json = await resp.json();
      let displayResult = json.message + "\n\n";
      if (json.data) {
        // New parser response format
        displayResult += `Import Statistics:\n`;
        displayResult += `  • Total sections: ${json.data.total}\n`;
        displayResult += `  • Newly created: ${json.data.upserted}\n`;
        displayResult += `  • Updated: ${json.data.updated}\n`;
        displayResult += `  • Skipped: ${json.data.skipped || 0}\n\n`;

        // Show warnings if any
        if (json.data.warnings && json.data.warnings.length > 0) {
          displayResult += `Warnings (${json.data.warnings.length}):\n`;
          // Show first 10 warnings to avoid overwhelming the UI
          const displayWarnings = json.data.warnings.slice(0, 10);
          displayResult += displayWarnings.map((w: string) => `  • ${w}`).join("\n");
          if (json.data.warnings.length > 10) {
            displayResult += `\n  ... and ${json.data.warnings.length - 10} more warnings\n`;
          }
          displayResult += "\n\n";
        }

        // Show errors if any
        if (json.data.errors && json.data.errors.length > 0) {
          displayResult += `Errors (${json.data.errors.length}):\n`;
          // Show first 10 errors
          const displayErrors = json.data.errors.slice(0, 10);
          displayResult += displayErrors.map((e: string) => `  • ${e}`).join("\n");
          if (json.data.errors.length > 10) {
            displayResult += `\n  ... and ${json.data.errors.length - 10} more errors\n`;
          }
        }
      }
      setUploadStatus(displayResult);
    } catch (e) {
      clearTimeout(timeoutId);
      console.error("Upload error:", e);

      if (e instanceof Error) {
        if (e.name === "AbortError") {
          setUploadStatus("Upload timed out. The server may be restarting. Please try again in a moment.");
        } else if (e.message.includes("ECONNRESET") || e.message.includes("Failed to fetch")) {
          setUploadStatus("Connection was reset. The server may be restarting. Please wait a moment and try again.");
        } else {
          setUploadStatus(e.message);
        }
      } else {
        setUploadStatus("An unknown error occurred during upload.");
      }
    }
  };

  return (
    <Card>
      <div className="p-6 space-y-6">
        <h2 className="text-xl font-semibold mb-2">Import Class Schedule (PDF)</h2>
        <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
          <div className="space-y-4">
            <div>
              <Label>Term</Label>
              <Select value={semester} onValueChange={setSemester}>
                <SelectTrigger>
                  <SelectValue placeholder="Select term" />
                </SelectTrigger>
                <SelectContent>
                  {availableTerms.map((term) => (
                    <SelectItem key={term.value} value={term.value}>
                      {term.label}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <div>
              <Label htmlFor="subjects">Subjects (comma-separated, e.g. "CSE,MAT,AMS")</Label>
              <Input
                id="subjects"
                value={subjects}
                onChange={(e) => setSubjects(e.target.value)}
                placeholder="Enter subject codes..."
              />
            </div>
          </div>
          <div className="space-y-4">
            <Label htmlFor="schedule-pdf">Course Offerings PDF</Label>
            <Input id="schedule-pdf" type="file" accept=".pdf" onChange={(e) => handleFileUpload(e.target.files)} />
            <Button className="w-full bg-red-600 hover:bg-red-700" onClick={handleImport} disabled={!file || !semester}>
              Import Class Schedule
            </Button>
          </div>
        </div>
        {uploadStatus && <pre className="bg-gray-100 p-2 whitespace-pre-wrap text-sm">{uploadStatus}</pre>}
      </div>
    </Card>
  );
}

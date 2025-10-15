import { useState } from "react";
import { Card } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { useManualApiResource } from "@/hooks/api";

const availableTerms = [
  { value: "202509", label: "Fall 2025" },
  { value: "202501", label: "Spring 2025" },
  { value: "202408", label: "Summer 2024" },
  { value: "202401", label: "Spring 2024" },
];

interface ImportResponse {
  message: string;
  data?: {
    total: number;
    upserted: number;
    updated: number;
    skipped?: number;
    subjectsFilter?: string;
    originalTotal?: number;
    warnings?: string[];
    errors?: string[];
  };
}

export default function ImportScheduleSection() {
  const [semester, setSemester] = useState("");
  const [subjects, setSubjects] = useState<string>("");
  const [file, setFile] = useState<File | null>(null);
  const [uploadStatus, setUploadStatus] = useState<string>("");

  const { data, loading, error, fetchNow } = useManualApiResource<ImportResponse>();

  const handleFileUpload = (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setFile(files[0]);
    setUploadStatus("");
  };

  const handleImport = async () => {
    if (!file || !semester) return;

    setUploadStatus("");

    const fd = new FormData();
    fd.append("file", file);

    let url = `/schedule/import?semester=${semester}`;
    if (subjects.trim()) {
      url += `&subjects=${encodeURIComponent(subjects.trim())}`;
    }

    console.log("Starting upload to:", url);
    console.log("File size:", file.size, "bytes");

    try {
      await fetchNow(url, {
        method: "POST",
        body: fd,
      });
    } catch (e) {
      console.error("Upload error:", e);
    }
  };

  // Format the display result when data or error changes
  const getDisplayStatus = () => {
    if (loading) {
      return "Uploading and processing PDF...";
    }

    if (error) {
      // Handle specific error messages
      if (error.includes("ECONNRESET") || error.includes("Failed to fetch")) {
        return "Connection was reset. The server may be restarting. Please wait a moment and try again.";
      }
      if (error.includes("timeout") || error.includes("timed out")) {
        return "Upload timed out. The server may be restarting. Please try again in a moment.";
      }
      return `Error: ${error}`;
    }

    if (data) {
      let displayResult = `${data.message}\n\n`;

      if (data.data) {
        const stats = data.data;
        displayResult += `Stats: ${stats.total} total, ${stats.upserted} new, ${stats.updated} updated`;
        if (stats.skipped !== undefined) {
          displayResult += `, ${stats.skipped} skipped`;
        }
        displayResult += "\n";

        if (stats.subjectsFilter) {
          displayResult += `Filter: ${stats.subjectsFilter} (${stats.originalTotal} before filtering)\n`;
        }

        if (stats.warnings && stats.warnings.length > 0) {
          displayResult += `\nWarnings (${stats.warnings.length}):\n`;
          displayResult += stats.warnings.join("\n") + "\n";
        }

        if (stats.errors && stats.errors.length > 0) {
          displayResult += `\nErrors (${stats.errors.length}):\n`;
          displayResult += stats.errors.join("\n") + "\n";
        }
      }

      return displayResult;
    }

    return uploadStatus;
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
            <Button
              className="w-full bg-red-600 hover:bg-red-700"
              onClick={handleImport}
              disabled={!file || !semester || loading}
            >
              {loading ? "Importing..." : "Import Class Schedule"}
            </Button>
          </div>
        </div>
        {getDisplayStatus() && <pre className="bg-gray-100 p-2 whitespace-pre-wrap text-sm">{getDisplayStatus()}</pre>}
      </div>
    </Card>
  );
}

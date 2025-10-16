import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { FileInput } from "./FileInput";
import { toast } from "sonner";
import axios from "axios";

interface ImportResponse {
  success: boolean;
  message: string;
  data: {
    success: boolean;
    message: string;
    imported: number;
    skipped: number;
    errors?: string[];
    warnings?: string[];
  };
}

async function importYamlFile(endpoint: string, file: File): Promise<ImportResponse> {
  const text = await file.text();
  const response = await axios.post<ImportResponse>(`/api/import/${endpoint}`, text, {
    headers: {
      "Content-Type": "text/plain",
    },
  });
  return response.data;
}

export const UserDataImportCard = () => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    setLoading(true);
    try {
      const result = await importYamlFile("users", file);
      if (result.data.success) {
        toast.success(result.data.message);
        if (result.data.warnings && result.data.warnings.length > 0) {
          result.data.warnings.forEach((warning) => toast.warning(warning));
        }
        if (result.data.errors && result.data.errors.length > 0) {
          result.data.errors.forEach((error) => toast.error(error));
        }
        setFile(null);
      } else {
        toast.error(result.data.message);
      }
    } catch (error) {
      toast.error(`Import failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>User Data Import</CardTitle>
        <CardDescription>Import user data from YAML file</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <label className="font-medium">User Data YAML File</label>
          <FileInput file={file} onFileChange={setFile} />
          <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
        </div>
        <Button
          className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white"
          onClick={handleImport}
          disabled={loading || !file}
        >
          {loading ? "Importing..." : "Import User Data"}
        </Button>
      </CardContent>
    </Card>
  );
};

export const ClassScheduleImportCard = () => {
  const [file, setFile] = useState<File | null>(null);
  const [semester, setSemester] = useState<string>("");
  const [subjects, setSubjects] = useState<string>("");
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    if (!file || !semester) {
      toast.error("Please select both term and PDF file");
      return;
    }

    setLoading(true);
    try {
      const formData = new FormData();
      formData.append("file", file);

      const params = new URLSearchParams({ semester });
      const trimmedSubjects = subjects.trim();
      if (trimmedSubjects) {
        params.append("subjects", trimmedSubjects);
      }

      const response = await axios.post(`/api/schedule/import?${params.toString()}`, formData, {
        headers: {
          "Content-Type": "multipart/form-data",
        },
        timeout: 120000, // 2 minute timeout for large PDFs
      });

      if (response.data.success) {
        const data = response.data.data;

        // Show success message with statistics
        toast.success(
          `Successfully imported ${data.total} sections: ${data.upserted} new, ${data.updated} updated, ${data.skipped} skipped`,
          { duration: 5000 },
        );

        // Show warnings if any (limit to first 10 to avoid overwhelming UI)
        if (data.warnings && data.warnings.length > 0) {
          const warningCount = data.warnings.length;
          const displayWarnings = data.warnings.slice(0, 10);

          displayWarnings.forEach((warning: string) => {
            toast.warning(warning, { duration: 4000 });
          });

          if (warningCount > 10) {
            toast.info(`...and ${warningCount - 10} more warnings (check console for full list)`, {
              duration: 5000,
            });
            console.warn("Import warnings:", data.warnings);
          }
        }

        // Show errors if any
        if (data.errors && data.errors.length > 0) {
          const errorCount = data.errors.length;
          const displayErrors = data.errors.slice(0, 5);

          displayErrors.forEach((error: string) => {
            toast.error(error, { duration: 6000 });
          });

          if (errorCount > 5) {
            toast.error(`...and ${errorCount - 5} more errors (check console for full list)`, {
              duration: 6000,
            });
            console.error("Import errors:", data.errors);
          }
        }

        setFile(null);
        setSemester("");
        setSubjects("");
      } else {
        toast.error(response.data.message || "Import failed");
      }
    } catch (error) {
      if (axios.isAxiosError(error)) {
        if (error.code === "ECONNABORTED") {
          toast.error("Import timed out. Large PDFs may take longer - try importing fewer subjects at a time.");
        } else if (error.response) {
          toast.error(`Import failed: ${error.response.data?.message || error.message}`);
        } else {
          toast.error(`Network error: ${error.message}`);
        }
      } else {
        toast.error(`Import failed: ${error instanceof Error ? error.message : "Unknown error"}`);
      }
      console.error("Import error:", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Class Schedule Import</CardTitle>
        <CardDescription>
          Import undergraduate class schedule from SBU Course Offerings PDF using PDF.js-based parser
        </CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="font-medium">Term</label>
            <Select value={semester} onValueChange={setSemester}>
              <SelectTrigger>
                <SelectValue placeholder="Select Term" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="fall-2025">Fall 2025 (202509)</SelectItem>
                <SelectItem value="spring-2026">Spring 2026 (202601)</SelectItem>
                <SelectItem value="summer-2025">Summer 2025 (202505)</SelectItem>
                <SelectItem value="winter-2025">Winter 2025 (202501)</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div className="space-y-2">
            <Label htmlFor="subjects" className="font-medium">
              Subject Filter (Optional)
            </Label>
            <Input
              id="subjects"
              value={subjects}
              onChange={(e) => setSubjects(e.target.value)}
              placeholder="e.g., CSE,MAT,AMS"
            />
            <p className="text-xs text-muted-foreground">
              Import only specific departments (comma-separated). Leave blank to import all subjects from PDF.
            </p>
          </div>
          <div className="space-y-2">
            <label className="font-medium">Course Offerings PDF</label>
            <FileInput file={file} onFileChange={setFile} accept=".pdf" />
            <p className="text-xs text-muted-foreground">
              Upload the "Undergraduate Courses" PDF from SBU's Course Offerings by Term page. Large PDFs (20,000+
              sections) may take 30-60 seconds to process.
            </p>
          </div>
        </div>
        <Button
          className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white"
          onClick={handleImport}
          disabled={loading || !file || !semester}
        >
          {loading ? "Importing... Please wait" : "Import Class Schedule"}
        </Button>
      </CardContent>
    </Card>
  );
};

export const AcademicCalendarImportCard = () => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    setLoading(true);
    try {
      const result = await importYamlFile("academic-calendar", file);
      if (result.data.success) {
        toast.success(result.data.message);
        setFile(null);
      } else {
        toast.error(result.data.message);
      }
    } catch (error) {
      toast.error(`Import failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Academic Calendar Import</CardTitle>
        <CardDescription>Import academic calendar for a term</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="font-medium">Academic Calendar YAML File</label>
            <FileInput file={file} onFileChange={setFile} />
            <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
          </div>
        </div>
        <Button
          className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white"
          onClick={handleImport}
          disabled={loading || !file}
        >
          {loading ? "Importing..." : "Import Academic Calendar"}
        </Button>
      </CardContent>
    </Card>
  );
};

export const DegreeRequirementsImportCard = () => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    setLoading(true);
    try {
      const result = await importYamlFile("graduation-requirements", file);
      if (result.data.success) {
        toast.success(result.data.message);
        setFile(null);
      } else {
        toast.error(result.data.message);
      }
    } catch (error) {
      toast.error(`Import failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Degree Requirements Import</CardTitle>
        <CardDescription>Import degree requirements for majors and minors</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <label className="font-medium">Degree Requirements YAML File</label>
          <FileInput file={file} onFileChange={setFile} />
          <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
        </div>
        <Button
          className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white"
          onClick={handleImport}
          disabled={loading || !file}
        >
          {loading ? "Importing..." : "Import Degree Requirements"}
        </Button>
      </CardContent>
    </Card>
  );
};

export const RoomsImportCard = () => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);

  const handleImport = async () => {
    if (!file) {
      toast.error("Please select a file first");
      return;
    }

    setLoading(true);
    try {
      const result = await importYamlFile("rooms", file);
      if (result.data.success) {
        toast.success(result.data.message);
        if (result.data.errors && result.data.errors.length > 0) {
          result.data.errors.forEach((error) => toast.warning(error));
        }
        setFile(null);
      } else {
        toast.error(result.data.message);
      }
    } catch (error) {
      toast.error(`Import failed: ${error instanceof Error ? error.message : "Unknown error"}`);
    } finally {
      setLoading(false);
    }
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Room Capacities Import</CardTitle>
        <CardDescription>Import room locations and capacities from YAML file</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-2">
          <label className="font-medium">Rooms YAML File</label>
          <FileInput file={file} onFileChange={setFile} />
          <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
        </div>
        <Button
          className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white"
          onClick={handleImport}
          disabled={loading || !file}
        >
          {loading ? "Importing..." : "Import Room Capacities"}
        </Button>
      </CardContent>
    </Card>
  );
};

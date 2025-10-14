import { useState } from "react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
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

export const ClassScheduleImportCard = () => (
  <Card>
    <CardHeader>
      <CardTitle>Class Schedule Import</CardTitle>
      <CardDescription>Import undergraduate class schedule from SBU Course Offerings PDF</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="space-y-4">
        <div className="space-y-2">
          <label className="font-medium">Term</label>
          <Select>
            <SelectTrigger>
              <SelectValue placeholder="Select Term" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="fall-2025">Fall 2025</SelectItem>
              <SelectItem value="spring-2026">Spring 2026</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <div className="space-y-2">
          <label className="font-medium">Course Offerings PDF</label>
          <FileInput file={null} onFileChange={() => {}} accept=".pdf" />
          <p className="text-xs text-muted-foreground">PDF from SBU's Course Offerings by Term page</p>
        </div>
      </div>
      <Button className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white" disabled>
        Import Class Schedule (Not Implemented)
      </Button>
    </CardContent>
  </Card>
);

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

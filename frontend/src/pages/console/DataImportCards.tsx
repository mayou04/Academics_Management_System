import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileInput } from "./FileInput";
import { useState } from "react";
import { apiFetch } from "@/lib/utils";
import { useToast } from "@/hooks/use-toast";

interface ImportResponse {
  message?: string;
  imported?: number;
}

export const UserDataImportCard = () => {
  const [file, setFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleImport = async () => {
    if (!file) {
      toast({
        title: "Error",
        description: "Please select a file first",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const yamlContent = await file.text();
      const response = (await apiFetch("/import/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ yamlContent }),
      })) as ImportResponse;

      toast({
        title: "Success",
        description: response.message || "Users imported successfully",
      });
      setFile(null);
    } catch (error) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Failed to import users",
        variant: "destructive",
      });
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
          <FileInput file={file} onFileChange={setFile} accept=".yaml,.yml" />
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
  const [term, setTerm] = useState("");
  const [loading] = useState(false);
  const { toast } = useToast();

  const handleImport = () => {
    if (!file || !term) {
      toast({
        title: "Error",
        description: "Please select both a term and a file",
        variant: "destructive",
      });
      return;
    }

    // TODO: Implement PDF parsing when backend endpoint is ready
    toast({
      title: "Coming Soon",
      description: "PDF import functionality will be implemented soon",
    });
  };

  return (
    <Card>
      <CardHeader>
        <CardTitle>Class Schedule Import</CardTitle>
        <CardDescription>Import undergraduate class schedule from SBU Course Offerings PDF</CardDescription>
      </CardHeader>
      <CardContent>
        <div className="space-y-4">
          <div className="space-y-2">
            <label className="font-medium">Term</label>
            <Select value={term} onValueChange={setTerm}>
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
            <FileInput file={file} onFileChange={setFile} accept=".pdf" />
            <p className="text-xs text-muted-foreground">PDF from SBU's Course Offerings by Term page</p>
          </div>
        </div>
        <Button
          className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white"
          onClick={handleImport}
          disabled={loading || !file || !term}
        >
          {loading ? "Importing..." : "Import Class Schedule"}
        </Button>
      </CardContent>
    </Card>
  );
};

export const AcademicCalendarImportCard = () => {
  const [file, setFile] = useState<File | null>(null);
  const [term, setTerm] = useState("");
  const [loading, setLoading] = useState(false);
  const { toast } = useToast();

  const handleImport = async () => {
    if (!file) {
      toast({
        title: "Error",
        description: "Please select a file first",
        variant: "destructive",
      });
      return;
    }

    if (!term) {
      toast({
        title: "Error",
        description: "Please select a term",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const yamlContent = await file.text();
      const response = (await apiFetch("/import/academic-calendar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ yamlContent }),
      })) as ImportResponse;

      toast({
        title: "Success",
        description: response.message || "Academic calendar imported successfully",
      });
      setFile(null);
      setTerm("");
    } catch (error) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Failed to import academic calendar",
        variant: "destructive",
      });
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
            <label className="font-medium">Term</label>
            <Select value={term} onValueChange={setTerm}>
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
            <label className="font-medium">Academic Calendar YAML File</label>
            <FileInput file={file} onFileChange={setFile} accept=".yaml,.yml" />
            <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
          </div>
        </div>
        <Button
          className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white"
          onClick={handleImport}
          disabled={loading || !file || !term}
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
  const { toast } = useToast();

  const handleImport = async () => {
    if (!file) {
      toast({
        title: "Error",
        description: "Please select a file first",
        variant: "destructive",
      });
      return;
    }

    setLoading(true);
    try {
      const yamlContent = await file.text();
      const response = (await apiFetch("/import/graduation-requirements", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ yamlContent }),
      })) as ImportResponse;

      toast({
        title: "Success",
        description: response.message || "Graduation requirements imported successfully",
      });
      setFile(null);
    } catch (error) {
      toast({
        title: "Import Failed",
        description: error instanceof Error ? error.message : "Failed to import graduation requirements",
        variant: "destructive",
      });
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
          <FileInput file={file} onFileChange={setFile} accept=".yaml,.yml" />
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

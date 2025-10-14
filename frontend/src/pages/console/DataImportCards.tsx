import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { FileInput } from "./FileInput";

export const UserDataImportCard = () => (
  <Card>
    <CardHeader>
      <CardTitle>User Data Import</CardTitle>
      <CardDescription>Import user data from YAML file</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="space-y-2">
        <label className="font-medium">User Data YAML File</label>
        <FileInput />
        <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
      </div>
      <Button className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white">Import User Data</Button>
    </CardContent>
  </Card>
);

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
          <FileInput />
          <p className="text-xs text-muted-foreground">PDF from SBU's Course Offerings by Term page</p>
        </div>
      </div>
      <Button className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white">Import Class Schedule</Button>
    </CardContent>
  </Card>
);

export const AcademicCalendarImportCard = () => (
  <Card>
    <CardHeader>
      <CardTitle>Academic Calendar Import</CardTitle>
      <CardDescription>Import academic calendar for a term</CardDescription>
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
          <label className="font-medium">Academic Calendar YAML File</label>
          <FileInput />
          <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
        </div>
      </div>
      <Button className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white">Import Academic Calendar</Button>
    </CardContent>
  </Card>
);

export const DegreeRequirementsImportCard = () => (
  <Card>
    <CardHeader>
      <CardTitle>Degree Requirements Import</CardTitle>
      <CardDescription>Import degree requirements for majors and minors</CardDescription>
    </CardHeader>
    <CardContent>
      <div className="space-y-2">
        <label className="font-medium">Degree Requirements YAML File</label>
        <FileInput />
        <p className="text-xs text-muted-foreground">Supported format: (.yaml)</p>
      </div>
      <Button className="mt-4 w-full bg-red-600 hover:bg-red-700 text-white">Import Degree Requirements</Button>
    </CardContent>
  </Card>
);

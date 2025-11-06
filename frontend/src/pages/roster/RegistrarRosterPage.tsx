import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { toast } from "sonner";

/**
 * Registrar Roster Page
 *
 * Requirements (Section 7):
 * - All rosters are visible to registrars
 * - Can search for any class by department, term, instructor, class number
 * - View complete roster for any section
 * - Grades are visible in rosters
 *
 * This is a simplified implementation placeholder.
 * Full implementation would include:
 * - Class search by multiple criteria
 * - Integration with existing roster display components
 * - Grade viewing (read-only for registrars unless they're also instructors)
 */
const RegistrarRosterPage = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [searchType, setSearchType] = useState<"classNumber" | "department" | "instructor">("classNumber");

  // TODO: Implement class search functionality
  // Should call /api/course-sections with appropriate filters
  // Then display results and allow selecting a section to view its roster
  // Reuse RosterStudent display components from InstructorRosterPage

  const handleSearch = () => {
    toast.info("Search functionality to be implemented");

    // TODO: Implement search logic:
    // 1. Call /api/course-sections with filters based on searchType and searchTerm
    // 2. Display matching sections in a table/list
    // 3. Allow clicking on a section to view its roster
    // 4. Use the same getSectionRoster endpoint as instructors
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Registrar - View All Rosters</h1>

      <div className="bg-white border rounded-lg p-6 mb-6">
        <h2 className="text-lg font-semibold mb-4">Search for Class Rosters</h2>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 mb-4">
          <Select value={searchType} onValueChange={(value) => setSearchType(value as typeof searchType)}>
            <SelectTrigger>
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="classNumber">Class Number</SelectItem>
              <SelectItem value="department">Department</SelectItem>
              <SelectItem value="instructor">Instructor Name</SelectItem>
            </SelectContent>
          </Select>

          <Input
            placeholder={`Enter ${searchType === "classNumber" ? "class number" : searchType === "department" ? "department code" : "instructor name"}...`}
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <Button onClick={handleSearch}>Search</Button>
        </div>

        <div className="border rounded-lg p-4 text-center text-gray-500">
          <p className="font-medium mb-2">Roster Access for Registrars</p>
          <p className="text-sm">
            As a registrar, you have access to view rosters for any class. Search for a class above to view its roster
            and submitted grades.
          </p>
        </div>
      </div>

      {/* TODO: Display search results here */}
      {/* TODO: When a section is selected, display roster using shared components */}
    </div>
  );
};

export default RegistrarRosterPage;

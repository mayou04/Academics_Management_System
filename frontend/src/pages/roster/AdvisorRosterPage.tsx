import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "sonner";

/**
 * Academic Advisor Roster Page
 *
 * Requirements (Section 7):
 * - Academic advisors can view rosters for classes in their academic unit
 * - University-level advisors: all classes
 * - College-level advisors: classes in their college
 * - Department-level advisors: classes in their subject
 * - Advisors have read-only access (cannot submit grades)
 *
 * This is a simplified implementation placeholder.
 * Full implementation would include:
 * - Fetch advisor's academic unit from user profile
 * - Filter classes based on advisor's access level
 * - Display rosters for classes in their unit
 * - Read-only view of grades (no submission capability)
 */
const AdvisorRosterPage = () => {
  const [searchTerm, setSearchTerm] = useState("");
  const [advisorLevel, setAdvisorLevel] = useState<"university" | "college" | "department">("department");
  const [advisorUnit, setAdvisorUnit] = useState<string>("");

  // TODO: Fetch current user's advisor information
  // Should get: advisorLevel (university/college/department) and unit (e.g., "CSE", "CEAS")
  useEffect(() => {
    // TODO: Call /api/users/me to get current user's advisor role and unit
    // For now, using placeholder values
    setAdvisorLevel("department");
    setAdvisorUnit("CSE");
  }, []);

  const handleSearch = () => {
    toast.info("Search functionality to be implemented");

    // TODO: Implement filtered class search:
    // 1. Call /api/course-sections with filters:
    //    - If university advisor: no filter (all classes)
    //    - If college advisor: filter by college code
    //    - If department advisor: filter by subject code
    // 2. Also apply searchTerm filter for course number, instructor, etc.
    // 3. Display matching sections
    // 4. Allow clicking to view roster (read-only)
  };

  const getAccessDescription = () => {
    switch (advisorLevel) {
      case "university":
        return "You have access to view rosters for all classes across the university.";
      case "college":
        return `You have access to view rosters for classes in ${advisorUnit} college.`;
      case "department":
        return `You have access to view rosters for ${advisorUnit} department classes.`;
    }
  };

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Academic Advisor - View Rosters</h1>

      <div className="bg-white border rounded-lg p-6 mb-6">
        <div className="mb-4 p-4 bg-blue-50 border border-blue-200 rounded-lg">
          <p className="font-medium text-blue-900 mb-1">Your Access Level</p>
          <p className="text-sm text-blue-700">{getAccessDescription()}</p>
          <p className="text-xs text-blue-600 mt-2">
            Note: Academic advisors have read-only access to rosters. You cannot submit or modify grades.
          </p>
        </div>

        <h2 className="text-lg font-semibold mb-4">Search for Class Rosters</h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
          <Input
            placeholder="Search by course number, instructor name..."
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
          />

          <Button onClick={handleSearch}>Search Classes</Button>
        </div>

        <div className="border rounded-lg p-4 text-center text-gray-500">
          <p className="text-sm">
            Search for classes within your academic unit to view rosters and track student enrollment.
          </p>
        </div>
      </div>

      {/* TODO: Display search results filtered by advisor's academic unit */}
      {/* TODO: When a section is selected, display read-only roster */}
      {/* TODO: Use shared roster display components but disable grade editing */}
    </div>
  );
};

export default AdvisorRosterPage;

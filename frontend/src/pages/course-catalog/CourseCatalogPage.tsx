import { useState } from "react";
import type { Course } from "@/types/course";
import FullPageContainer from "@/components/FullPageContainer";
import CourseSearchForm from "@/pages/course-catalog/CourseSearchForm";
import CourseResults from "@/pages/course-catalog/CourseResults";

const mockCourses: Course[] = [
  {
    id: "CSE307",
    name: "Principles of Programming Languages",
    credits: 3,
    description: "An introduction to programming languages...",
    prerequisites: "C or higher: CSE 214 or CSE 260; CSE 216 or CSE 260; CSE major",
    antirequisites: "",
    corequisites: "",
    department: "CSE",
    number: 307,
    sbcs: [],
    requisite: {},
  },
  {
    id: "CSE310",
    name: "Computer Networks",
    credits: 3,
    description: "Overview of computer networks. End systems...",
    prerequisites: "C or higher: CSE 214 or CSE 260; CSE 220 or ISE 218; CSE major",
    antirequisites: "",
    corequisites: "",
    department: "CSE",
    number: 310,
    sbcs: [],
    requisite: {},
  },
  {
    id: "CSE311",
    name: "Systems Administration",
    credits: 3,
    description: "This course covers practical techniques to manage...",
    prerequisites: "C or higher: CSE 214 or CSE 260; CSE 220 or ISE 218; CSE major",
    antirequisites: "",
    corequisites: "",
    department: "CSE",
    number: 311,
    sbcs: [],
    requisite: {},
  },
];

const CourseCatalogPage = () => {
  const [searchResults, setSearchResults] = useState<Course[]>(mockCourses);

  const handleSearch = (filters: unknown) => {
    // TODO: handleSearch
    console.log(filters);
    console.log("Searching with filters:", filters);
    setSearchResults(mockCourses);
  };

  return (
    <FullPageContainer>
      <div className="w-full max-w-5xl mx-auto">
        <h1 className="text-2xl font-bold mb-4 text-text">Course Catalog</h1>
        <div className="rounded-lg bg-background-card shadow-sm p-6 mb-6">
          <CourseSearchForm onSearch={handleSearch} />
        </div>
        <CourseResults courses={searchResults} />
      </div>
    </FullPageContainer>
  );
};

export default CourseCatalogPage;

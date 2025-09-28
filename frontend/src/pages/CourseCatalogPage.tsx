import { useState } from "react";
import { Typography, Paper, Box } from "@mui/material";
import FullPageContainer from "@/components/misc/FullPageContainer";
import type { Course } from "@/types/course";
import CourseSearchForm from "@/components/catalog/CourseSearchForm";
import CourseResults from "@/components/catalog/CourseResults";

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
      <Box sx={{ flexGrow: 1, width: "100%" }}>
        <Typography variant="h4" sx={{ mb: 2, mt: 0 }}>
          Course Catalog
        </Typography>
        <Paper sx={{ p: 3, mb: 3 }}>
          <CourseSearchForm onSearch={handleSearch} />
        </Paper>
        <CourseResults courses={searchResults} />
      </Box>
    </FullPageContainer>
  );
};

export default CourseCatalogPage;

import { NavLink, Routes, Route, useLocation, Navigate } from "react-router-dom";
import {
  UserDataImportCard,
  ClassScheduleImportCard,
  AcademicCalendarImportCard,
  DegreeRequirementsImportCard,
  RoomsImportCard,
} from "@/pages/console/DataImportCards";
import ScraperCatalogTab from "@/pages/console/ScraperCatalogTab";
import SectionsManagement from "@/pages/console/SectionsManagement";

const tabRoutes = [
  { path: "scraper", label: "Course Catalog Scraper" },
  { path: "data-import", label: "Data Import" },
  { path: "enrollment", label: "Enrollment Periods" },
  { path: "roster", label: "Class Roster & Management" },
  { path: "degree-req", label: "Degree Requirement Management" },
];

const ConsolePage = () => {
  const location = useLocation();
  const basePath = "/console";
  const activeTab =
    tabRoutes.find((tab) => location.pathname.startsWith(`${basePath}/${tab.path}`))?.path || "data-import";

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Console &gt; Data management</h1>
      <div className="flex gap-2 mb-4">
        {tabRoutes.map((tab) => (
          <NavLink
            key={tab.path}
            to={`${basePath}/${tab.path}`}
            className={({ isActive }) =>
              `px-4 py-2 rounded font-medium text-sm transition-colors ${
                isActive ? "bg-primary-light text-primary" : "text-text hover:bg-secondary-light hover:text-text"
              }`
            }
            end
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
      <Routes>
        <Route path="scraper" element={<ScraperCatalogTab />} />
        <Route
          path="data-import"
          element={
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              <UserDataImportCard />
              <ClassScheduleImportCard />
              <AcademicCalendarImportCard />
              <DegreeRequirementsImportCard />
              <RoomsImportCard />
            </div>
          }
        />
        <Route path="roster" element={<SectionsManagement />} />
        {/* Add other tab routes as needed */}
        <Route path="*" element={<Navigate to={`${basePath}/${activeTab}`} replace />} />
      </Routes>
    </div>
  );
};

export default ConsolePage;

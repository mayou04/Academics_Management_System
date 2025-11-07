import { NavLink, Routes, Route, useLocation, Navigate, Outlet } from "react-router-dom";
import {
  UserDataImportCard,
  ClassScheduleImportCard,
  AcademicCalendarImportCard,
  DegreeRequirementsImportCard,
  RoomsImportCard,
} from "@/pages/console/DataImportCards";
import ScraperCatalogTab from "@/pages/console/ScraperCatalogTab";

import RegistrarRosterPage from "@/pages/roster/RegistrarRosterPage";
import PlaceRegistrationHoldPage from "@/pages/holds/PlaceRegistrationHoldPage";

const tabRoutes = [
  { path: "import", label: "Data Import" },
  { path: "scraper", label: "Course Catalog Scraper" },
  { path: "enrollment", label: "Enrollment Periods" },
  { path: "roster", label: "Class Roster & Management" },
  { path: "holds", label: "Registration Holds" },
  { path: "degrees", label: "Degree Requirement Management" },
];

function getTabInfo(pathname: string) {
  const basePath = "/console";
  return tabRoutes.find((tab) => pathname.startsWith(`${basePath}/${tab.path}`)) || tabRoutes[0];
}

const ConsoleTabLayout = () => {
  return <Outlet />;
};

const ConsolePage = () => {
  const location = useLocation();
  const basePath = "/console";
  const tabInfo = getTabInfo(location.pathname);
  const activeTab = tabInfo.path;

  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">{tabInfo.label}</h1>
      <div className="flex gap-2 mb-4">
        {tabRoutes.map((tab) => (
          <NavLink
            key={tab.path}
            to={`${basePath}/${tab.path}`}
            className={({ isActive }) =>
              `px-4 py-2 rounded font-medium text-sm transition-colors outline-none focus-visible:ring-2 focus-visible:ring-primary focus-visible:ring-offset-2 border ${
                isActive
                  ? "bg-primary-light text-primary border-primary ring-2 ring-primary ring-offset-2"
                  : "text-text border-gray-300 dark:border-gray-600 hover:bg-secondary-light hover:text-text"
              }`
            }
            tabIndex={0}
            end
          >
            {tab.label}
          </NavLink>
        ))}
      </div>
      <Routes>
        <Route element={<ConsoleTabLayout />}>
          <Route
            path="import"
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
          <Route path="scraper" element={<ScraperCatalogTab />} />
          <Route path="roster" element={<RegistrarRosterPage />} />
          <Route path="holds" element={<PlaceRegistrationHoldPage />} />
          {/* Enrollment and Degrees tabs to be implemented */}
          <Route path="enrollment" element={<div>Enrollment Periods management coming soon.</div>} />
          <Route path="degrees" element={<div>Degree Requirement management coming soon.</div>} />
        </Route>
        <Route path="*" element={<Navigate to={`${basePath}/${activeTab}`} replace />} />
      </Routes>
    </div>
  );
};

export default ConsolePage;

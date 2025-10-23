import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";

import {
  UserDataImportCard,
  ClassScheduleImportCard,
  AcademicCalendarImportCard,
  DegreeRequirementsImportCard,
  RoomsImportCard,
} from "./DataImportCards";
import ScraperCatalogTab from "./ScraperCatalogTab";
import SectionsManagement from "./SectionsManagement";

const ConsolePage = () => {
  return (
    <div className="p-6">
      <h1 className="text-2xl font-bold mb-4">Console &gt; Data management</h1>
      <Tabs defaultValue="data-import">
        <TabsList>
          <TabsTrigger value="scraper">Course Catalog Scraper</TabsTrigger>
          <TabsTrigger value="data-import">Data Import</TabsTrigger>
          <TabsTrigger value="enrollment">Enrollment Periods</TabsTrigger>
          <TabsTrigger value="roster">Class Roster & Management</TabsTrigger>
          <TabsTrigger value="degree-req">Degree Requirement Management</TabsTrigger>
        </TabsList>
        <TabsContent value="scraper" className="mt-6">
          <ScraperCatalogTab />
        </TabsContent>
        <TabsContent value="data-import" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <UserDataImportCard />
            <ClassScheduleImportCard />
            <AcademicCalendarImportCard />
            <DegreeRequirementsImportCard />
            <RoomsImportCard />
          </div>
        </TabsContent>
        <TabsContent value="roster" className="mt-6">
          <SectionsManagement />
        </TabsContent>
      </Tabs>
    </div>
  );
};

export default ConsolePage;

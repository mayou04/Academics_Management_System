import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  UserDataImportCard,
  ClassScheduleImportCard,
  AcademicCalendarImportCard,
  DegreeRequirementsImportCard,
} from "./DataImportCards";
import { DatabaseStatsCard } from "./DatabaseStatsCard";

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
        <TabsContent value="data-import" className="mt-6">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <DatabaseStatsCard />
            <UserDataImportCard />
            <ClassScheduleImportCard />
            <AcademicCalendarImportCard />
            <DegreeRequirementsImportCard />
          </div>
        </TabsContent>
        {/* Add other TabsContent components here */}
      </Tabs>
    </div>
  );
};

export default ConsolePage;

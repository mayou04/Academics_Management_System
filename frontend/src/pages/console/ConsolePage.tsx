import { useState } from "react";
import FullPageContainer from "@/components/FullPageContainer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ImportScheduleSection from "@/pages/console/sections/ImportScheduleSection";
import UserDataImportSection from "@/pages/console/sections/UserDataImportSection";
import AcademicCalendarImportSection from "@/pages/console/sections/AcademicCalendarImportSection";
import DegreeRequirementsImportSection from "@/pages/console/sections/DegreeRequirementsImportSection";
import SystemDateOverrideSection from "@/pages/console/sections/SystemDateOverrideSection";

const ConsolePage = () => {
  const [tab, setTab] = useState("data-import");

  return (
    <FullPageContainer>
      <div className="w-full max-w-5xl mx-auto py-8">
        <Tabs value={tab} onValueChange={setTab} className="mb-6">
          <TabsList className="w-full justify-start border-b">
            <TabsTrigger value="scraper">Course Catalog Scraper</TabsTrigger>
            <TabsTrigger value="data-import">Data Import</TabsTrigger>
            <TabsTrigger value="enrollment">Enrollment Periods</TabsTrigger>
            <TabsTrigger value="roster">Class Roster & Management</TabsTrigger>
            <TabsTrigger value="requirements">Degree Requirement Management</TabsTrigger>
          </TabsList>
          <TabsContent value="scraper" className="mt-4">
            <div className="text-muted-foreground">Course catalog scraper functionality coming soon...</div>
          </TabsContent>
          <TabsContent value="data-import" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-6">
              <UserDataImportSection />
              <ImportScheduleSection />
              <AcademicCalendarImportSection />
              <DegreeRequirementsImportSection />
            </div>
            <SystemDateOverrideSection />
          </TabsContent>
          <TabsContent value="enrollment" className="mt-4">
            <div className="text-muted-foreground">Enrollment periods management coming soon...</div>
          </TabsContent>
          <TabsContent value="roster" className="mt-4">
            <div className="text-muted-foreground">Class roster and management features coming soon...</div>
          </TabsContent>
          <TabsContent value="requirements" className="mt-4">
            <div className="text-muted-foreground">Degree requirement management coming soon...</div>
          </TabsContent>
        </Tabs>
      </div>
    </FullPageContainer>
  );
};

export default ConsolePage;

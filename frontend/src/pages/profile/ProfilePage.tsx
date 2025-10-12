import { useState } from "react";
import FullPageContainer from "@/components/FullPageContainer";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ProfileHeader from "@/pages/profile/ProfileHeader";
import AcademicInfoCard from "@/pages/profile/AcademicInfoCard";
import HoldsCard from "@/pages/profile/HoldsCard";
import NotificationsCard from "@/pages/profile/NotificationsCard";

const ProfilePage = () => {
  const [tab, setTab] = useState("overview");

  return (
    <FullPageContainer>
      <div className="w-full max-w-6xl mx-auto">
        <Tabs value={tab} onValueChange={setTab} className="mb-6">
          <TabsList>
            <TabsTrigger value="overview">Overview</TabsTrigger>
            <TabsTrigger value="schedule">Class Schedule</TabsTrigger>
            <TabsTrigger value="history">Academic History</TabsTrigger>
            <TabsTrigger value="degree">Degree Status</TabsTrigger>
            <TabsTrigger value="audit">Audit Log</TabsTrigger>
          </TabsList>
          <TabsContent value="overview" className="mt-4">
            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div className="md:col-span-3">
                <ProfileHeader />
              </div>
              <div className="md:col-span-1">
                <AcademicInfoCard />
              </div>
              <div className="md:col-span-1">
                <HoldsCard />
              </div>
              <div className="md:col-span-1">
                <NotificationsCard />
              </div>
            </div>
          </TabsContent>
          {/* TODO: Add content for other tabs */}
        </Tabs>
      </div>
    </FullPageContainer>
  );
};

export default ProfilePage;

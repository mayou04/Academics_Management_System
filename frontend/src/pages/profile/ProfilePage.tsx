import { useState } from "react";
import { useParams } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ProfileHeader from "@/pages/profile/ProfileHeader";
import AcademicInfoCard from "@/pages/profile/AcademicInfoCard";
import HoldsCard from "@/pages/profile/HoldsCard";
import NotificationsCard from "@/pages/profile/NotificationsCard";
import ClassScheduleTab from "@/pages/profile/ClassScheduleTab";
import AcademicHistoryTab from "@/pages/profile/AcademicHistoryTab";
import DegreeStatusTab from "@/pages/profile/DegreeStatusTab";
import AuditLogTab from "@/pages/profile/AuditLogTab";
import { useAutoApiResource } from "@/hooks/api";
import type { IUser } from "@/types/user";
import { useAuth } from "@/contexts/AuthContext";

const ProfilePage = () => {
  const [tab, setTab] = useState("overview");
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser } = useAuth();

  // Determine API endpoint based on whether we have a userId or should fetch by email
  const apiEndpoint = userId
    ? `/users/${userId}`
    : currentUser?.email
      ? `/users/email?email=${encodeURIComponent(currentUser.email)}`
      : null;

  const { data: user, loading, error } = useAutoApiResource<IUser>(apiEndpoint);

  if (loading) {
    return <div className="p-6">Loading profile...</div>;
  }

  if (error) {
    return <div className="p-6 text-destructive">Failed to load profile: {error}</div>;
  }

  if (!user) {
    return <div className="p-6">User not found.</div>;
  }

  return (
    <div className="p-6">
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
                <ProfileHeader user={user} />
              </div>
              <div className="md:col-span-1">
                <AcademicInfoCard user={user} />
              </div>
              <div className="md:col-span-1">
                <HoldsCard />
              </div>
              <div className="md:col-span-1">
                <NotificationsCard />
              </div>
            </div>
          </TabsContent>
          <TabsContent value="schedule" className="mt-4">
            <ClassScheduleTab user={user} />
          </TabsContent>
          <TabsContent value="history" className="mt-4">
            <AcademicHistoryTab user={user} />
          </TabsContent>
          <TabsContent value="degree" className="mt-4">
            <DegreeStatusTab user={user} />
          </TabsContent>
          <TabsContent value="audit" className="mt-4">
            <AuditLogTab user={user} />
          </TabsContent>
        </Tabs>
      </div>
    </div>
  );
};

export default ProfilePage;

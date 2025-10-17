import { useState } from "react";
import { useParams } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ProfileHeader from "@/pages/profile/ProfileHeader";
import AcademicInfoCard from "@/pages/profile/AcademicInfoCard";
import WaivedTimeConflictsCard from "@/pages/profile/WaivedTimeConflictsCard";
import HoldsCard from "@/pages/profile/HoldsCard";
import NotificationsCard from "@/pages/profile/NotificationsCard";
import ClassScheduleTab from "@/pages/profile/ClassScheduleTab";
import AcademicHistoryTab from "@/pages/profile/AcademicHistoryTab";
import DegreeStatusTab from "@/pages/profile/DegreeStatusTab";
import AuditLogTab from "@/pages/profile/AuditLogTab";
import { useAutoApiResource } from "@/hooks/api";
import type { User as IUser } from "@app-types";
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
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <h2 className="text-xl font-semibold text-yellow-900 mb-2">Profile Not Found</h2>
          <p className="text-yellow-700 mb-4">Your account has not been imported into the system yet.</p>
          <p className="text-sm text-yellow-600">
            Please contact a registrar to import your student data, or use the import feature if you have access.
          </p>
        </div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <h2 className="text-xl font-semibold text-yellow-900 mb-2">Profile Not Found</h2>
          <p className="text-yellow-700 mb-4">Your account has not been imported into the system yet.</p>
          <p className="text-sm text-yellow-600">
            Please contact a registrar to import your student data, or use the import feature if you have access.
          </p>
        </div>
      </div>
    );
  }

  // Check if user has been properly imported (has SBU_ID)
  if (!user.SBU_ID || user.SBU_ID === 0) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <h2 className="text-xl font-semibold text-yellow-900 mb-2">Profile Not Imported</h2>
          <p className="text-yellow-700 mb-4">
            Your account exists but has not been fully imported into the system yet.
          </p>
          <p className="text-sm text-yellow-600 mb-2">
            <strong>Email:</strong> {user.email}
          </p>
          <p className="text-sm text-yellow-600">
            Please contact a registrar to import your student data with a valid SBU ID.
          </p>
        </div>
      </div>
    );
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
                <HoldsCard user={user} />
              </div>
              <div className="md:col-span-1">
                <WaivedTimeConflictsCard user={user} />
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

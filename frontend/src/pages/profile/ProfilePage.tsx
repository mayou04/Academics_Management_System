import { useState } from "react";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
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
import { UserRole } from "@app-types/enums";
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

  const { data: apiResponse, loading, error } = useAutoApiResource<{ data: IUser } | null>(apiEndpoint);
  // Only support ApiResponse envelope
  const user: IUser | null = apiResponse?.data ?? null;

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

  // Export user YAML by SBU ID
  const handleExport = async () => {
    try {
      const res = await fetch(`/api/users/export/${encodeURIComponent(String(user.SBU_ID))}`);
      if (!res.ok) throw new Error(`Export failed: ${res.statusText}`);
      const yaml = await res.text();
      const blob = new Blob([yaml], { type: "text/yaml" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `user-${user.SBU_ID}.yaml`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("User data exported");
    } catch (err) {
      toast.error(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  // Minimal profile for non-students
  if (String(user.role).toLowerCase() !== UserRole.Student.toLowerCase()) {
    return (
      <div className="p-6 max-w-2xl mx-auto">
        <div className="bg-white border border-gray-200 rounded-lg p-6 text-center">
          <h2 className="text-xl font-semibold text-gray-900 mb-2">User Profile</h2>
          <div className="mb-2">
            <strong>Name:</strong> {user.name}
          </div>
          <div className="mb-2">
            <strong>Email:</strong> {user.email}
          </div>
          <div className="mb-2">
            <strong>SBU ID:</strong> {user.SBU_ID}
          </div>
          <div className="mb-2">
            <strong>Role:</strong> {user.role}
          </div>
          <Button className="mt-4" variant="outline" onClick={handleExport}>
            Export
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="p-6">
      <div className="w-full max-w-6xl mx-auto">
        <div className="flex justify-end mb-4">
          <Button variant="outline" onClick={handleExport}>
            Export
          </Button>
        </div>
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

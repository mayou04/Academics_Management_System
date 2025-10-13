import { useState } from "react";
import { useParams } from "react-router-dom";
import { Tabs, TabsList, TabsTrigger, TabsContent } from "@/components/ui/tabs";
import ProfileHeader from "@/pages/profile/ProfileHeader";
import AcademicInfoCard from "@/pages/profile/AcademicInfoCard";
import HoldsCard from "@/pages/profile/HoldsCard";
import NotificationsCard from "@/pages/profile/NotificationsCard";
import { useAutoApiResource } from "@/hooks/api";
import type { IUser } from "@/types/user";
import { useAuth } from "@/contexts/AuthContext";

const ProfilePage = () => {
  const [tab, setTab] = useState("overview");
  const { userId } = useParams<{ userId: string }>();
  const { user: currentUser } = useAuth();

  // If a userId is in the URL, use it; otherwise, fall back to the current user's ID.
  const targetUserId = userId || currentUser?.id;

  const { data: user, loading, error } = useAutoApiResource<IUser>(targetUserId ? `/users/${targetUserId}` : null);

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
          {/* TODO: Add content for other tabs */}
        </Tabs>
      </div>
    </div>
  );
};

export default ProfilePage;

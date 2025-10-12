import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const ProfileHeader = () => {
  const { user } = useAuth();
  return (
    <div className="rounded-lg bg-primary-light p-6 flex items-center gap-6">
      <Avatar className="w-16 h-16 text-xl bg-primary text-primary-onPrimary flex items-center justify-center">
        {user?.picture ? (
          <img src={user.picture} alt={user?.name || "?"} className="rounded-full" />
        ) : (
          <span>{user?.name ? user.name[0] : "?"}</span>
        )}
      </Avatar>
      <div className="flex-1">
        <h2 className="text-2xl font-bold mb-1 text-text">{user?.name || "Student"}</h2>
        <div className="text-text-light mb-1">Computer Science Major, AMS Double Major</div>
        <div className="flex items-center gap-2 text-xs text-text-light">
          <Badge variant="default" className="font-bold bg-primary text-primary-onPrimary">
            U3
          </Badge>
          <span>ID: 114831223</span>
          <span>Email: {user?.email || ""}</span>
        </div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-green-600">3.85</div>
        <div className="text-xs text-text-light">Term GPA</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-text">3.77</div>
        <div className="text-xs text-text-light">Cumulative GPA</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-text">97</div>
        <div className="text-xs text-text-light">Cumulative Credits</div>
      </div>
    </div>
  );
};

export default ProfileHeader;

import { useAuth } from "@/contexts/AuthContext";
import { Avatar } from "@/components/ui/avatar";
import { Badge } from "@/components/ui/badge";

const ProfileHeader = () => {
  const { user } = useAuth();
  return (
    <div className="rounded-lg shadow p-6 flex items-center gap-6">
      <Avatar className="w-16 h-16 text-xl">
        {user?.picture ? (
          <img src={user.picture} alt={user?.name || "?"} />
        ) : (
          <span>{user?.name ? user.name[0] : "?"}</span>
        )}
      </Avatar>
      <div className="flex-1">
        <h2 className="text-2xl font-bold mb-1">{user?.name || "Student"}</h2>
        <div className="text-muted-foreground mb-1">Computer Science Major, AMS Double Major</div>
        <div className="flex items-center gap-2 text-xs text-muted-foreground">
          <Badge variant="default" className="font-bold">
            U3
          </Badge>
          <span>ID: 114831223</span>
          <span>Email: {user?.email || ""}</span>
        </div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold text-primary">3.85</div>
        <div className="text-xs text-muted-foreground">Term GPA</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold">3.77</div>
        <div className="text-xs text-muted-foreground">Cumulative GPA</div>
      </div>
      <div className="text-right">
        <div className="text-2xl font-bold">97</div>
        <div className="text-xs text-muted-foreground">Cumulative Credits</div>
      </div>
    </div>
  );
};

export default ProfileHeader;

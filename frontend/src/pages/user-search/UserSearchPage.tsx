/**
 * User Search Page - Search for users by various criteria
 * TP: GPT-4.1 - Fixed import/export and user search functionality
 */
import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useManualApiResource } from "@/hooks/api";
import type { User as IUser } from "@app-types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const searchTypes = {
  name: "Name",
  studentId: "User ID",
  email: "Email",
  major: "Major",
  minor: "Minor",
  aoi: "AOI",
  college: "College",
  role: "Role",
};

const UserSearchPage = () => {
  const [searchType, setSearchType] = useState("name");
  const [searchValue, setSearchValue] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const navigate = useNavigate();

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data: users, loading, error, fetchNow } = useManualApiResource<any>();
  // Extract user list from ApiResponse envelope
  const userList: IUser[] = users && Array.isArray(users.data) ? users.data : [];

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (!searchValue) {
      // Optional: Prevent search if value is empty
      return;
    }
    const query = new URLSearchParams({
      type: searchType,
      value: searchValue,
    }).toString();
    fetchNow(`/users/search?${query}`);
    setHasSearched(true);
  };

  const handleUserClick = (sbuId: number) => {
    navigate(`/user-search/${sbuId}`);
  };

  // Export user YAML by SBU ID
  const handleExport = async (sbuId: number) => {
    try {
      const res = await fetch(`/api/users/export/${encodeURIComponent(String(sbuId))}`);
      if (!res.ok) throw new Error(`Export failed: ${res.statusText}`);
      const yaml = await res.text();
      const blob = new Blob([yaml], { type: "text/yaml" });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `user-${sbuId}.yaml`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
      toast.success("User data exported");
    } catch (err) {
      toast.error(`Export failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">User Search</h1>
      <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4 mb-6">
        <Select value={searchType} onValueChange={setSearchType}>
          <SelectTrigger className="w-48">
            <SelectValue placeholder="Search By" />
          </SelectTrigger>
          <SelectContent>
            {Object.entries(searchTypes).map(([key, value]) => (
              <SelectItem key={key} value={key}>
                {value}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
        <Input
          className="flex-1"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          placeholder="Enter search value"
        />
        <Button type="submit" className="w-32">
          Search
        </Button>
      </form>
      {loading && <div>Loading...</div>}
      {error && <div className="text-red-500">{error}</div>}
      {hasSearched && !loading && !error && (
        <div>
          {userList.length > 0 ? (
            <ul className="divide-y divide-gray-200">
              {userList.map((user) => (
                <li key={user.SBU_ID} className="py-4 flex items-center justify-between hover:bg-gray-50 px-2 rounded">
                  <div className="flex-1 cursor-pointer" onClick={() => handleUserClick(user.SBU_ID)}>
                    <div className="font-semibold">{user.name}</div>
                    <div className="text-sm text-gray-500">
                      {user.email} &middot; {user.role}
                    </div>
                  </div>
                  <Button variant="outline" size="sm" className="ml-4" onClick={() => handleExport(user.SBU_ID)}>
                    Export
                  </Button>
                </li>
              ))}
            </ul>
          ) : (
            <div>No users found.</div>
          )}
        </div>
      )}
    </div>
  );
};

export default UserSearchPage;

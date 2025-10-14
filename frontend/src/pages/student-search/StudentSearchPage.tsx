import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useManualApiResource } from "@/hooks/api";
import { type IUser } from "@/types/user";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";

const searchTypes = {
  name: "Name",
  studentId: "Student ID",
  email: "Email",
  major: "Major",
  minor: "Minor",
  graduation: "Graduation",
  aoi: "AOI",
  universityEntry: "University Entry",
  college: "College",
};

const StudentSearchPage = () => {
  const [searchType, setSearchType] = useState("name");
  const [searchValue, setSearchValue] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const navigate = useNavigate();

  const { data: users, loading, error, fetchNow } = useManualApiResource<IUser[]>();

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
    const searchUrl = `/users/search?${query}`;
    console.log("Searching with URL:", searchUrl);
    fetchNow(searchUrl);
    setHasSearched(true);
  };

  const handleUserClick = (userId: string) => {
    navigate(`/profile/${userId}`);
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Student Search</h1>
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
          placeholder="Search Value"
          value={searchValue}
          onChange={(e: React.ChangeEvent<HTMLInputElement>) => setSearchValue(e.target.value)}
        />
        <Button type="submit" disabled={loading} className="w-32">
          {loading ? "Searching..." : "Search"}
        </Button>
      </form>
      {error && <div className="text-destructive mb-4">Failed to fetch users: {error}</div>}
      <div className="rounded-lg shadow divide-y">
        {!hasSearched ? (
          <div className="p-4 text-muted-foreground">Please select a search category and enter a value to begin.</div>
        ) : loading ? (
          <div className="p-4">Loading...</div>
        ) : users && users.length > 0 ? (
          users.map((user) => (
            <button
              key={user.id}
              className="w-full text-left p-4 hover:bg-accent transition-colors flex items-center gap-3"
              onClick={() => handleUserClick(String(user.id))}
            >
              {/* TODO: Add Avatar if available */}
              <div className="flex-1">
                <div className="font-semibold">{user.name}</div>
                <div className="text-xs text-muted-foreground">
                  ID: {user.id} | Email: {user.email} | Major: {user.major || "N/A"}
                </div>
              </div>
            </button>
          ))
        ) : (
          <div className="p-4 text-muted-foreground">No students found.</div>
        )}
      </div>
    </div>
  );
};

export default StudentSearchPage;

import { useState } from "react";
import { useManualApiResource } from "@/hooks/api";
import type { User as IUser } from "@app-types";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Select, SelectTrigger, SelectValue, SelectContent, SelectItem } from "@/components/ui/select";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

// TODO: Add user role authentication and UI customization
// - Fetch current user role to determine hold type options
// - Advisors should only see "Academic Advising Hold" option
// - Registrars should only see "Financial Hold" option
// - Filter student search results based on advisor scope (university/college/department)

const PlaceRegistrationHoldPage = () => {
  const [searchValue, setSearchValue] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<IUser | null>(null);
  const [showModal, setShowModal] = useState(false);

  // Form state for hold placement
  const [holdType, setHoldType] = useState<"Academic Advising Hold" | "Financial Hold">("Academic Advising Hold");
  const [description, setDescription] = useState("");
  const [department, setDepartment] = useState("");
  const [note, setNote] = useState("");

  const { data: users, loading, error, fetchNow } = useManualApiResource<{ data: IUser[] }>();
  const { fetchNow: placeHold, loading: placingHold } = useManualApiResource<{ data: unknown }>();

  // Extract user list from ApiResponse envelope
  const userList: IUser[] = users && Array.isArray(users.data) ? users.data : [];

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (!searchValue) {
      toast.error("Please enter a search value");
      return;
    }
    // TODO: Add scope-based filtering for academic advisors
    // - University advisors: all students
    // - College advisors: students in same college
    // - Department advisors: students with declared majors in advisor's department
    // Search for students only using role filter
    const query = new URLSearchParams({
      type: "name",
      value: searchValue,
      role: "Student",
    }).toString();
    fetchNow(`/users/search?${query}`);
    setHasSearched(true);
  };

  const handleStudentClick = (user: IUser) => {
    setSelectedStudent(user);
    setShowModal(true);
    // Set default department based on user context (you may want to get this from session)
    // For now, leaving it empty for user to fill
  };

  const handlePlaceHold = async () => {
    if (!selectedStudent) return;

    if (!description.trim() || !department.trim()) {
      toast.error("Please fill in description and department");
      return;
    }

    try {
      await placeHold("/holds", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentSBU_ID: selectedStudent.SBU_ID,
          type: holdType,
          description: description.trim(),
          department: department.trim(),
          note: note.trim(),
        }),
      });

      toast.success(`Hold placed successfully on ${selectedStudent.name}`);
      setShowModal(false);
      // Reset form
      setDescription("");
      setDepartment("");
      setNote("");
      setSelectedStudent(null);
      // Refresh search results
      if (searchValue) {
        const query = new URLSearchParams({
          type: "name",
          value: searchValue,
          role: "Student",
        }).toString();
        fetchNow(`/users/search?${query}`);
      }
    } catch (err) {
      toast.error(`Failed to place hold: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Place Registration Hold</h1>
      <p className="text-gray-600 dark:text-gray-400 mb-6">
        Search for a student and place an academic advising or financial hold on their account.
      </p>

      <form onSubmit={handleSearch} className="flex flex-col md:flex-row gap-4 mb-6">
        <Input
          className="flex-1"
          value={searchValue}
          onChange={(e) => setSearchValue(e.target.value)}
          placeholder="Enter student name to search"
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
            <ul className="divide-y divide-gray-200 dark:divide-gray-700">
              {userList.map((user) => (
                <li key={user.SBU_ID} className="py-4 hover:bg-gray-50 dark:hover:bg-gray-800 transition-colors">
                  <button onClick={() => handleStudentClick(user)} className="w-full text-left flex items-center gap-4">
                    <img src={user.picture} alt={user.name} className="w-12 h-12 rounded-full" />
                    <div className="flex-1">
                      <div className="font-semibold">{user.name}</div>
                      <div className="text-sm text-gray-500">
                        SBU ID: {user.SBU_ID} • {user.email}
                      </div>
                      {user.role === "Student" && user.academicRecord && typeof user.academicRecord === "object" && (
                        <div className="text-sm text-gray-500">
                          {"declaredMajors" in user.academicRecord &&
                            Array.isArray(user.academicRecord.declaredMajors) &&
                            user.academicRecord.declaredMajors.length > 0 && (
                              <span>Majors: {user.academicRecord.declaredMajors.join(", ")}</span>
                            )}
                        </div>
                      )}
                    </div>
                  </button>
                </li>
              ))}
            </ul>
          ) : (
            <div className="text-gray-500">No students found matching your search.</div>
          )}
        </div>
      )}

      {/* Place Hold Modal */}
      <Dialog open={showModal} onOpenChange={setShowModal}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Place Registration Hold</DialogTitle>
            <DialogDescription>
              {selectedStudent && (
                <>
                  Student: <strong>{selectedStudent.name}</strong> (SBU ID: {selectedStudent.SBU_ID})
                </>
              )}
            </DialogDescription>
          </DialogHeader>

          <div className="grid gap-4 py-4">
            <div className="grid gap-2">
              <Label htmlFor="holdType">Hold Type</Label>
              {/* TODO: Dynamically populate hold type options based on current user role */}
              {/* Advisors: only "Academic Advising Hold", Registrars: only "Financial Hold" */}
              <Select value={holdType} onValueChange={(value) => setHoldType(value as typeof holdType)}>
                <SelectTrigger id="holdType">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="Academic Advising Hold">Academic Advising Hold</SelectItem>
                  <SelectItem value="Financial Hold">Financial Hold</SelectItem>
                </SelectContent>
              </Select>
            </div>

            <div className="grid gap-2">
              <Label htmlFor="description">Description *</Label>
              <Input
                id="description"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="e.g., Outstanding tuition balance"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="department">Department *</Label>
              <Input
                id="department"
                value={department}
                onChange={(e) => setDepartment(e.target.value)}
                placeholder="e.g., Bursar, Advising Office"
              />
            </div>

            <div className="grid gap-2">
              <Label htmlFor="note">Note (Optional)</Label>
              <Textarea
                id="note"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                placeholder="Additional notes about this hold"
                rows={3}
              />
            </div>
          </div>

          <DialogFooter>
            <Button variant="outline" onClick={() => setShowModal(false)} disabled={placingHold}>
              Cancel
            </Button>
            <Button onClick={handlePlaceHold} disabled={placingHold}>
              {placingHold ? "Placing Hold..." : "Place Hold"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default PlaceRegistrationHoldPage;

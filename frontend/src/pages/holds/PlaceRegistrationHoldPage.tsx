import { useState } from "react";
import { useManualApiResource } from "@/hooks/api";
import { useAuth } from "@/contexts/AuthContext";
import type { User as IUser } from "@app-types";
import { UserRole } from "@shared/user";
import { Button } from "@/components/ui/button";
import { toast } from "sonner";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogFooter } from "@/components/ui/dialog";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";

const ManageHoldsPage = () => {
  /*
   * Allows academic advisors and registrars to place and remove holds on students.
   */

  const { user: currentUser } = useAuth();
  const [searchValue, setSearchValue] = useState("");
  const [hasSearched, setHasSearched] = useState(false);
  const [selectedStudent, setSelectedStudent] = useState<IUser | null>(null);
  const [showPlaceModal, setShowPlaceModal] = useState(false);
  const [showRemoveModal, setShowRemoveModal] = useState(false);
  const [selectedHold, setSelectedHold] = useState<{
    _id: string;
    type: string;
    description: string;
    department: string;
  } | null>(null);

  // Determine hold type based on user role
  const isAdvisor = currentUser?.role === UserRole.AcademicAdvisor;
  const holdType = isAdvisor ? "Academic Advising Hold" : "Financial Hold";

  // Form state for hold placement
  const [description, setDescription] = useState("");
  const [department, setDepartment] = useState("");
  const [note, setNote] = useState("");

  const { data: users, loading, error, fetchNow } = useManualApiResource<{ data: IUser[] }>();
  const { fetchNow: placeHold, loading: placingHold } = useManualApiResource<{ data: unknown }>();
  const { fetchNow: removeHold, loading: removingHold } = useManualApiResource<{ data: unknown }>();

  // Extract user list from ApiResponse envelope and filter based on advisor scope
  const rawUserList: IUser[] = users && Array.isArray(users.data) ? users.data : [];

  // Filter students based on advisor scope
  const userList: IUser[] = rawUserList.filter((student) => {
    if (!isAdvisor || !currentUser) return true; // Registrars see all students

    const advisor = currentUser as unknown as { level?: string; academicUnit?: string[] };
    const studentData = student as unknown as { college?: string; academicRecord?: { declaredMajors?: string[] } };

    // University-level advisors can see all students
    if (advisor.level === "university") return true;

    // College-level advisors can only see students in their college
    if (advisor.level === "college") {
      const studentCollege = studentData.college;
      return studentCollege && advisor.academicUnit?.includes(studentCollege);
    }

    // Department-level advisors can only see students with declared majors in their department
    if (advisor.level === "department") {
      const studentMajors = studentData.academicRecord?.declaredMajors || [];
      return studentMajors.some((major) => advisor.academicUnit?.includes(major));
    }

    return false;
  });

  const handleSearch = (event: React.FormEvent) => {
    event.preventDefault();
    if (!searchValue) {
      toast.error("Please enter a search value");
      return;
    }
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
    setShowPlaceModal(true);
    // Set default department based on user context (you may want to get this from session)
    // For now, leaving it empty for user to fill
  };

  const handleRemoveHoldClick = (
    user: IUser,
    hold: { _id: string; type: string; description: string; department: string },
  ) => {
    setSelectedStudent(user);
    setSelectedHold(hold);
    setShowRemoveModal(true);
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
      setShowPlaceModal(false);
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

  // TP: GPT-5
  const handleRemoveHold = async () => {
    if (!selectedStudent || !selectedHold) return;

    try {
      await removeHold(`/holds/${selectedHold._id}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          studentSBU_ID: (selectedStudent as unknown as { SBU_ID: number }).SBU_ID,
        }),
      });

      toast.success(`Hold removed successfully from ${selectedStudent.name}`);
      setShowRemoveModal(false);
      setSelectedHold(null);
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
      toast.error(`Failed to remove hold: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="p-6 max-w-5xl mx-auto">
      <h1 className="text-2xl font-bold mb-4">Manage Registration Holds</h1>
      <p className="text-gray-600 dark:text-gray-400 mb-6">
        Search for a student to view, place, or remove registration holds.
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
              {userList.map((user) => {
                // Get student's holds
                const studentData = user as unknown as {
                  academicRecord?: {
                    accountHolds?: Array<{
                      _id: string;
                      type: string;
                      description: string;
                      department: string;
                      placedAt: Date;
                    }>;
                  };
                };
                const holds = studentData.academicRecord?.accountHolds?.filter((h) => typeof h !== "string") || [];

                // Filter holds by role: advisors see advising holds, registrars see financial holds
                const visibleHolds = holds.filter((hold) => {
                  if (isAdvisor && hold.type === "Academic Advising Hold") return true;
                  if (!isAdvisor && hold.type === "Financial Hold") return true;
                  return false;
                });

                return (
                  <li key={user.SBU_ID} className="py-4">
                    <div className="flex items-start gap-4">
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

                        {/* Show existing holds */}
                        {visibleHolds.length > 0 && (
                          <div className="mt-3 space-y-2">
                            <div className="text-sm font-medium text-gray-700">Current Holds:</div>
                            {visibleHolds.map((hold) => {
                              // Format placedAt date
                              let placedAtStr = "N/A";
                              if (hold.placedAt) {
                                try {
                                  placedAtStr = new Date(hold.placedAt).toLocaleDateString();
                                } catch {
                                  placedAtStr = String(hold.placedAt);
                                }
                              }

                              return (
                                <div key={hold._id} className="bg-red-50 border border-red-200 rounded p-2 text-sm">
                                  <div className="flex items-start justify-between gap-2">
                                    <div className="flex-1">
                                      <div className="font-medium text-red-900">{hold.type}</div>
                                      <div className="text-red-700">{hold.description}</div>
                                      <div className="text-red-600 text-xs">
                                        {hold.department} • Placed {placedAtStr}
                                      </div>
                                    </div>
                                    <Button
                                      size="sm"
                                      variant="outline"
                                      className="border-red-600 text-red-600 hover:bg-red-600 hover:text-white"
                                      onClick={() => handleRemoveHoldClick(user, hold)}
                                    >
                                      Remove
                                    </Button>
                                  </div>
                                </div>
                              );
                            })}
                          </div>
                        )}

                        {/* Place new hold button */}
                        <div className="mt-3">
                          <Button size="sm" variant="outline" onClick={() => handleStudentClick(user)}>
                            Place New Hold
                          </Button>
                        </div>
                      </div>
                    </div>
                  </li>
                );
              })}
            </ul>
          ) : (
            <div className="text-gray-500">No students found matching your search.</div>
          )}
        </div>
      )}

      {/* Place Hold Modal */}
      <Dialog open={showPlaceModal} onOpenChange={setShowPlaceModal}>
        <DialogContent className="bg-white">
          <DialogHeader>
            <DialogTitle>Place {holdType}</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-600 mb-2">Student: {selectedStudent?.name}</p>
              <p className="text-sm text-gray-600 mb-2">SBU ID: {selectedStudent?.SBU_ID}</p>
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
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setShowPlaceModal(false);
                setDescription("");
                setDepartment("");
                setNote("");
              }}
              className="border-gray-300"
            >
              Cancel
            </Button>
            <Button
              onClick={handlePlaceHold}
              disabled={placingHold || !description.trim() || !department.trim()}
              className="bg-red-600 text-white hover:bg-red-700 transition-transform duration-100"
            >
              {placingHold ? "Placing Hold..." : "Place Hold"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>

      {/* Remove Hold Modal */}
      <Dialog open={showRemoveModal} onOpenChange={setShowRemoveModal}>
        <DialogContent className="bg-white">
          <DialogHeader>
            <DialogTitle>Remove Hold</DialogTitle>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <p className="text-sm text-gray-600 mb-2">Student: {selectedStudent?.name}</p>
              <p className="text-sm text-gray-600 mb-2">SBU ID: {selectedStudent?.SBU_ID}</p>
            </div>

            {selectedHold && (
              <div className="bg-red-50 border border-red-200 rounded p-3">
                <div className="font-medium text-red-900">{selectedHold.type}</div>
                <div className="text-red-700 text-sm">{selectedHold.description}</div>
                <div className="text-red-600 text-xs">{selectedHold.department}</div>
              </div>
            )}

            <p className="text-sm text-gray-600">
              Are you sure you want to remove this hold? The student will be able to register for classes.
            </p>
          </div>
          <DialogFooter className="gap-2 sm:gap-0">
            <Button
              variant="outline"
              onClick={() => {
                setShowRemoveModal(false);
                setSelectedHold(null);
              }}
              className="border-gray-300"
            >
              Cancel
            </Button>
            <Button
              onClick={handleRemoveHold}
              disabled={removingHold}
              className="bg-red-600 text-white hover:bg-red-700 duration-100"
            >
              {removingHold ? "Removing..." : "Remove Hold"}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
};

export default ManageHoldsPage;

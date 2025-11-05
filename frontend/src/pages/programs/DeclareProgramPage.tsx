import { useState, useMemo } from "react";
import { useAuth } from "@/contexts/AuthContext";
import { useAutoApiResource, useManualApiResource } from "@/hooks/api";
import { Button } from "@/components/ui/button";
import { Card } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Combobox } from "@/components/ui/combobox";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog";
import { toast } from "sonner";
import type { User as IUser, Program, ProgramDeclarationRequest } from "@app-types";
import { ProgramType, UserRole } from "@app-types/enums";
import { GraduationCap, X, Plus } from "lucide-react";

const DeclareProgramPage = () => {
  const { user: currentUser } = useAuth();
  const [majorName, setMajorName] = useState("");
  const [majorCode, setMajorCode] = useState("");
  const [minorName, setMinorName] = useState("");
  const [minorCode, setMinorCode] = useState("");
  const [dropTarget, setDropTarget] = useState<{ programId: string; programName: string; type: string } | null>(null);
  const [isDeclaringMajor, setIsDeclaringMajor] = useState(false);
  const [isDeclaringMinor, setIsDeclaringMinor] = useState(false);

  // Fetch current user profile to get academic record
  const apiEndpoint = currentUser?.email ? `/users/email?email=${encodeURIComponent(currentUser.email)}` : null;

  const { data: apiResponse, loading, error, fetchNow } = useAutoApiResource<{ data: IUser } | null>(apiEndpoint);
  const user: IUser | null = apiResponse?.data ?? null;

  // Fetch available majors and minors from API
  const { data: majorsResponse } = useAutoApiResource<{ data: Program[] }>("/programs/majors");
  const { data: minorsResponse } = useAutoApiResource<{ data: Program[] }>("/programs/minors");

  // Convert programs to combobox options
  const majorOptions = useMemo(() => {
    const programs = majorsResponse?.data || [];
    return programs.map((p) => ({
      value: p.name,
      label: p.name,
    }));
  }, [majorsResponse]);

  const minorOptions = useMemo(() => {
    const programs = minorsResponse?.data || [];
    return programs.map((p) => ({
      value: p.name,
      label: p.name,
    }));
  }, [minorsResponse]);

  // Manual API resource for declaring programs
  const { fetchNow: declareMajor } = useManualApiResource();
  const { fetchNow: declareMinor } = useManualApiResource();
  const { fetchNow: dropProgram } = useManualApiResource();

  if (loading) {
    return <div className="p-6">Loading...</div>;
  }

  if (error || !user) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <h2 className="text-xl font-semibold text-yellow-900 mb-2">Profile Not Found</h2>
          <p className="text-yellow-700">Your account has not been imported into the system yet.</p>
        </div>
      </div>
    );
  }

  // Only students have academic records
  if (user.role !== UserRole.Student) {
    return (
      <div className="p-6 max-w-4xl mx-auto">
        <div className="bg-yellow-50 border border-yellow-200 rounded-lg p-6 text-center">
          <h2 className="text-xl font-semibold text-yellow-900 mb-2">Access Denied</h2>
          <p className="text-yellow-700">This page is only available to students.</p>
        </div>
      </div>
    );
  }

  // Extract programs from academic record
  const academicRecord = user.academicRecord;
  const isAcademicRecordObject = typeof academicRecord === "object" && academicRecord !== null;
  const programs: Program[] =
    isAcademicRecordObject && Array.isArray(academicRecord.programs)
      ? (academicRecord.programs.filter((p: Program | string): p is Program => typeof p !== "string") as Program[])
      : [];

  const majors = programs.filter((p) => p.type === ProgramType.Major);
  const minors = programs.filter((p) => p.type === ProgramType.Minor);

  // Extract pending declarations
  const declarations: ProgramDeclarationRequest[] =
    isAcademicRecordObject && Array.isArray(academicRecord.programDeclarationRequests)
      ? (academicRecord.programDeclarationRequests.filter(
          (d: ProgramDeclarationRequest | string): d is ProgramDeclarationRequest => typeof d !== "string",
        ) as ProgramDeclarationRequest[])
      : [];

  const pendingDeclarations = declarations.filter((d) => !d.isApproved);

  const handleDeclareMajor = async () => {
    if (!majorName.trim()) {
      toast.error("Please enter a major name");
      return;
    }

    setIsDeclaringMajor(true);
    try {
      await declareMajor("/programs/major/declare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programName: majorName,
          programCode: majorCode || undefined,
        }),
      });

      toast.success("Major declaration submitted successfully");
      setMajorName("");
      setMajorCode("");

      // Refresh user data
      fetchNow();
      console.log(apiResponse);
    } catch (err) {
      toast.error(`Failed to declare major: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsDeclaringMajor(false);
    }
  };

  const handleDeclareMinor = async () => {
    if (!minorName.trim()) {
      toast.error("Please enter a minor name");
      return;
    }

    setIsDeclaringMinor(true);
    try {
      await declareMinor("/programs/minor/declare", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          programName: minorName,
          programCode: minorCode || undefined,
        }),
      });

      toast.success("Minor declaration submitted successfully");
      setMinorName("");
      setMinorCode("");

      // Refresh user data
      fetchNow();
    } catch (err) {
      toast.error(`Failed to declare minor: ${err instanceof Error ? err.message : String(err)}`);
    } finally {
      setIsDeclaringMinor(false);
    }
  };

  const handleDropProgram = async () => {
    if (!dropTarget) return;

    try {
      const endpoint =
        dropTarget.type === ProgramType.Major
          ? `/programs/major/${dropTarget.programId}`
          : `/programs/minor/${dropTarget.programId}`;

      await dropProgram(endpoint, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
      });

      toast.success(`${dropTarget.type} dropped successfully`);
      setDropTarget(null);

      // Refresh user data
      fetchNow();
    } catch (err) {
      toast.error(`Failed to drop program: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div className="p-6 max-w-4xl mx-auto">
      <div className="flex items-center gap-3 mb-6">
        <GraduationCap className="w-8 h-8 text-blue-600" />
        <h1 className="text-3xl font-bold text-gray-900">Declare Programs</h1>
      </div>

      {/* Current Programs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6 mb-8">
        {/* Declared Majors */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <GraduationCap className="w-5 h-5" />
            Declared Majors
          </h2>
          {majors.length === 0 ? (
            <p className="text-gray-500 italic">No majors declared</p>
          ) : (
            <div className="space-y-3">
              {majors.map((major) => (
                <div key={major._id} className="flex items-center justify-between p-3 bg-blue-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{major.name}</p>
                    {major.programCode && <p className="text-sm text-gray-600">{major.programCode}</p>}
                    <Badge variant="outline" className="mt-1">
                      {major.college}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDropTarget({ programId: major._id, programName: major.name, type: "Major" })}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>

        {/* Declared Minors */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <GraduationCap className="w-5 h-5" />
            Declared Minors
          </h2>
          {minors.length === 0 ? (
            <p className="text-gray-500 italic">No minors declared</p>
          ) : (
            <div className="space-y-3">
              {minors.map((minor) => (
                <div key={minor._id} className="flex items-center justify-between p-3 bg-green-50 rounded-lg">
                  <div>
                    <p className="font-medium text-gray-900">{minor.name}</p>
                    {minor.programCode && <p className="text-sm text-gray-600">{minor.programCode}</p>}
                    <Badge variant="outline" className="mt-1">
                      {minor.college}
                    </Badge>
                  </div>
                  <Button
                    variant="ghost"
                    size="sm"
                    onClick={() => setDropTarget({ programId: minor._id, programName: minor.name, type: "Minor" })}
                  >
                    <X className="w-4 h-4" />
                  </Button>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Pending Declarations */}
      {pendingDeclarations.length > 0 && (
        <Card className="p-6 mb-8 bg-yellow-50 border-yellow-200">
          <h2 className="text-xl font-semibold mb-4">Pending Approvals</h2>
          <div className="space-y-3">
            {pendingDeclarations.map((declaration) => {
              const program = typeof declaration.program === "string" ? null : declaration.program;
              return (
                <div key={declaration._id} className="p-3 bg-white rounded-lg border border-yellow-300">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="font-medium text-gray-900">{program?.name || "Unknown Program"}</p>
                      <p className="text-sm text-gray-600">Awaiting advisor approval</p>
                    </div>
                    <Badge variant="secondary">Pending</Badge>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Declare New Programs */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
        {/* Declare Major Form */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Declare a Major
          </h2>
          <div className="space-y-4">
            <div>
              <Label htmlFor="majorName">Major Name *</Label>
              <Combobox
                options={majorOptions}
                value={majorName}
                onValueChange={setMajorName}
                placeholder="Select or type a major..."
                searchPlaceholder="Search majors or type your own..."
                emptyMessage="No majors found. You can type your own."
              />
            </div>
            <div>
              <Label htmlFor="majorCode">Program Code (Optional)</Label>
              <Input
                id="majorCode"
                placeholder="e.g., CSE"
                value={majorCode}
                onChange={(e) => setMajorCode(e.target.value)}
              />
            </div>
            <Button onClick={handleDeclareMajor} disabled={isDeclaringMajor || !majorName.trim()} className="w-full">
              {isDeclaringMajor ? "Submitting..." : "Declare Major"}
            </Button>
          </div>
        </Card>

        {/* Declare Minor Form */}
        <Card className="p-6">
          <h2 className="text-xl font-semibold mb-4 flex items-center gap-2">
            <Plus className="w-5 h-5" />
            Declare a Minor
          </h2>
          <div className="space-y-4">
            <div>
              <Label htmlFor="minorName">Minor Name *</Label>
              <Combobox
                options={minorOptions}
                value={minorName}
                onValueChange={setMinorName}
                placeholder="Select or type a minor..."
                searchPlaceholder="Search minors or type your own..."
                emptyMessage="No minors found. You can type your own."
              />
            </div>
            <div>
              <Label htmlFor="minorCode">Program Code (Optional)</Label>
              <Input
                id="minorCode"
                placeholder="e.g., MAT"
                value={minorCode}
                onChange={(e) => setMinorCode(e.target.value)}
              />
            </div>
            <Button onClick={handleDeclareMinor} disabled={isDeclaringMinor || !minorName.trim()} className="w-full">
              {isDeclaringMinor ? "Submitting..." : "Declare Minor"}
            </Button>
          </div>
        </Card>
      </div>

      {/* Drop Confirmation Dialog */}
      <AlertDialog open={dropTarget !== null} onOpenChange={(open) => !open && setDropTarget(null)}>
        <AlertDialogContent>
          <AlertDialogHeader>
            <AlertDialogTitle>Drop {dropTarget?.type}?</AlertDialogTitle>
            <AlertDialogDescription>
              Are you sure you want to drop <strong>{dropTarget?.programName}</strong>? This action cannot be undone.
            </AlertDialogDescription>
          </AlertDialogHeader>
          <AlertDialogFooter>
            <AlertDialogCancel>Cancel</AlertDialogCancel>
            <AlertDialogAction onClick={handleDropProgram} className="bg-red-600 hover:bg-red-700">
              Drop Program
            </AlertDialogAction>
          </AlertDialogFooter>
        </AlertDialogContent>
      </AlertDialog>
    </div>
  );
};

export default DeclareProgramPage;

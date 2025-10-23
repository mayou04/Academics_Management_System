import React, { useEffect, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { apiFetch } from "@/lib/utils";
import { toast } from "sonner";
import { useAuth } from "@/contexts/AuthContext";
import type { User } from "@app-types";

type Section = {
  _id: string;
  classNbr: number;
  capacity: number;
  waitlistCapacity: number;
  course: string;
  semester: number;
};
type ApiOk<T> = { success: true; message?: string; data?: T };
type ApiError = { success: false; message: string };
type PatchResp = ApiOk<{ updated?: Section }> | ApiError;

const SectionsManagement: React.FC = () => {
  // input vs applied semester: typing won't auto-run the search until user presses Enter or clicks Apply
  const [semesterInput, setSemesterInput] = useState<string>("");
  const [appliedSemester, setAppliedSemester] = useState<string>("");
  const [sections, setSections] = useState<Section[]>([]);
  const [loading, setLoading] = useState(false);
  const [editing, setEditing] = useState<Record<string, number>>({});
  const [page, setPage] = useState<number>(1);
  const [limit] = useState<number>(50);
  const [total, setTotal] = useState<number>(0);
  const { user } = useAuth();

  // live inputs (user typing)
  const [courseFilter, setCourseFilter] = useState<string>("");
  const [classNbrFilter, setClassNbrFilter] = useState<string>("");
  const [prefixFilter, setPrefixFilter] = useState<string>("");
  // applied filters (used to actually query backend). These only change when user presses Enter or hits Apply.
  const [appliedCourseFilter, setAppliedCourseFilter] = useState<string>("");
  const [appliedClassNbrFilter, setAppliedClassNbrFilter] = useState<string>("");
  const [appliedPrefixFilter, setAppliedPrefixFilter] = useState<string>("");

  // apply typed inputs to the actual query state
  const applyFilters = () => {
    setAppliedSemester(semesterInput.trim());
    setAppliedCourseFilter(courseFilter.trim());
    setAppliedClassNbrFilter(classNbrFilter.trim());
    setAppliedPrefixFilter(prefixFilter.trim());
    setPage(1);
  };

  useEffect(() => {
    if (!appliedSemester) return;
    const load = async () => {
      setLoading(true);
      try {
        // Build query params including applied filters
        const params = new URLSearchParams();
        params.append("semester", appliedSemester);
        params.append("page", String(page));
        params.append("limit", String(limit));
        if (appliedCourseFilter.trim()) params.append("course", appliedCourseFilter.trim());
        if (appliedClassNbrFilter.trim()) params.append("classNbr", appliedClassNbrFilter.trim());
        if (appliedPrefixFilter.trim()) params.append("prefix", appliedPrefixFilter.trim());

        const resp = (await apiFetch<{
          success: boolean;
          message?: string;
          data?: { sections: Section[]; total?: number };
        }>(`/sections?${params.toString()}`)) as
          | { success: boolean; message?: string; data?: { sections: Section[]; total?: number } }
          | Response
          | undefined;

        if (resp && typeof resp === "object" && "data" in resp && resp.data && Array.isArray(resp.data.sections)) {
          setSections(resp.data.sections);
          setTotal(resp.data.total ?? 0);
        } else {
          setSections([]);
          setTotal(0);
        }
      } catch (err) {
        toast.error(`Failed to load sections: ${err instanceof Error ? err.message : String(err)}`);
      } finally {
        setLoading(false);
      }
    };
    load();
  }, [appliedSemester, page, limit, appliedCourseFilter, appliedClassNbrFilter, appliedPrefixFilter]);

  const handleChange = (id: string, value: string) => {
    const n = Number(value);
    setEditing((s) => ({ ...s, [id]: Number.isNaN(n) ? 0 : n }));
  };

  const saveCapacity = async (sectionId: string) => {
    let newCap = editing[sectionId];
    // If user didn't edit (no entry in editing), fall back to current section capacity
    if (newCap === undefined) {
      const sec = sections.find((s) => s._id === sectionId);
      if (!sec) {
        toast.error("Section not found");
        return;
      }
      newCap = sec.capacity;
    }

    try {
      const headers: Record<string, string> = {};
      const sbuFromAuth =
        (user as User | null) && typeof (user as User).SBU_ID === "number" ? String((user as User).SBU_ID) : undefined;
      const sbuFromLocal = localStorage.getItem("user_sbu_id") || undefined;
      if (sbuFromAuth) headers["X-User-SBU-ID"] = sbuFromAuth;
      else if (sbuFromLocal) headers["X-User-SBU-ID"] = sbuFromLocal;

      const res = (await apiFetch<PatchResp>(`/sections/${sectionId}/capacity`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json", ...headers },
        body: JSON.stringify({ capacity: newCap }),
      })) as PatchResp | Response | undefined;

      if (res && typeof res === "object" && (res as PatchResp).success) {
        toast.success("Capacity updated");
        // update local list
        setSections((s) => s.map((sec) => (sec._id === sectionId ? { ...sec, capacity: newCap } : sec)));
        // clear editing value for this section
        setEditing((prev) => {
          const copy = { ...prev };
          delete copy[sectionId];
          return copy;
        });
      } else {
        let msg = "Failed to update capacity";
        if (res && typeof res === "object") {
          const r = res as ApiError;
          if (r && typeof r.message === "string") msg = r.message;
        }
        toast.error(msg);
      }
    } catch (err) {
      toast.error(`Update failed: ${err instanceof Error ? err.message : String(err)}`);
    }
  };

  return (
    <div>
      <h2 className="text-xl font-semibold mb-4">Section Capacity Management</h2>
      <Card>
        <CardHeader>
          <CardTitle>Load sections by semester</CardTitle>
          <CardDescription>Enter numeric semester ID (e.g., 202509 for Fall 2025)</CardDescription>
        </CardHeader>
        <CardContent>
          <div className="flex gap-2 mb-4">
            <Input
              placeholder="Test SBU_ID (optional)"
              defaultValue={localStorage.getItem("user_sbu_id") ?? ""}
              onBlur={(e) => {
                const v = e.currentTarget.value.trim();
                if (v) localStorage.setItem("user_sbu_id", v);
                else localStorage.removeItem("user_sbu_id");
              }}
            />
          </div>
          <div className="flex gap-2 mb-4">
            <Label className="flex items-center">Semester ID</Label>
            <Input
              value={semesterInput}
              onChange={(e) => setSemesterInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") applyFilters();
              }}
              placeholder="202509"
            />
          </div>

          <div className="space-y-4">
            <div className="flex items-center gap-3 mb-2">
              <div className="text-sm">Page:</div>
              <Button onClick={() => setPage((p) => Math.max(1, p - 1))} disabled={page <= 1}>
                Prev
              </Button>
              <div className="px-2">{page}</div>
              <Button onClick={() => setPage((p) => p + 1)} disabled={sections.length === 0 || page * limit >= total}>
                Next
              </Button>
              <div className="ml-auto text-sm">Total: {total}</div>
            </div>
            <div className="flex gap-2 mb-3">
              <Input
                placeholder="Course (e.g., CSE300)"
                value={courseFilter}
                onChange={(e) => setCourseFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyFilters();
                }}
              />
              <Input
                placeholder="ClassNbr (e.g., 12345)"
                value={classNbrFilter}
                onChange={(e) => setClassNbrFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyFilters();
                }}
              />
              <Input
                placeholder="Prefix (e.g., CSE)"
                value={prefixFilter}
                onChange={(e) => setPrefixFilter(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") applyFilters();
                }}
              />
              <Button onClick={() => applyFilters()}>Apply Filters</Button>
            </div>
            {loading ? (
              <div>Loading...</div>
            ) : sections.length === 0 ? (
              <div className="text-sm text-muted-foreground">No sections loaded.</div>
            ) : (
              sections.map((sec) => (
                <div key={sec._id} className="flex items-center gap-4 border rounded p-3">
                  <div className="w-48">
                    <div className="font-medium">{sec.course}</div>
                    <div className="text-sm text-muted-foreground">ClassNbr: {sec.classNbr}</div>
                  </div>
                  <div className="w-40">
                    <div className="text-sm">Capacity</div>
                    <Input
                      value={String(editing[sec._id] ?? sec.capacity)}
                      onChange={(e) => handleChange(sec._id, e.target.value)}
                    />
                  </div>
                  <div className="w-40">
                    <div className="text-sm">Waitlist</div>
                    <div>{sec.waitlistCapacity}</div>
                  </div>
                  <div className="ml-auto">
                    <Button onClick={() => saveCapacity(sec._id)}>Save</Button>
                  </div>
                </div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
};

export default SectionsManagement;

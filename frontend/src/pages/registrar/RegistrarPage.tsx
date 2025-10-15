// deprecated - use the console page instead
// Ignore this file for now

import { useState } from "react";
import { apiFetch } from "@/lib/utils";

export default function RegistrarPage() {
  const [semester, setSemester] = useState("fall-2025");
  const [subjects, setSubjects] = useState("");
  const [file, setFile] = useState<File | null>(null);
  const [uploadResult, setUploadResult] = useState<string>("");
  const [uploading, setUploading] = useState(false);
  const [sectionId, setSectionId] = useState("");
  const [capacity, setCapacity] = useState("");
  const [capResult, setCapResult] = useState<string>("");

  const onUpload = async () => {
    if (!file) return;
    setUploading(true);
    setUploadResult("Uploading and parsing PDF...");

    const fd = new FormData();
    fd.append("file", file);

    try {
      // Build query params
      const params = new URLSearchParams({ semester });
      if (subjects.trim()) {
        params.append("subjects", subjects.trim());
      }

      // Use native fetch to ensure Content-Type is set to multipart/form-data with boundary
      const resp = await fetch(`/api/schedule/import?${params.toString()}`, {
        method: "POST",
        body: fd,
      });

      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${txt}`);
      }

      const json = await resp.json();

      // Format the response nicely
      let resultText = `✅ ${json.message}\n\n`;

      if (json.data) {
        resultText += `📊 Statistics:\n`;
        resultText += `  - Total sections: ${json.data.total}\n`;
        resultText += `  - New sections: ${json.data.upserted}\n`;
        resultText += `  - Updated sections: ${json.data.updated}\n`;
        resultText += `  - Skipped: ${json.data.skipped}\n\n`;

        if (json.data.warnings && json.data.warnings.length > 0) {
          resultText += `⚠️ Warnings (${json.data.warnings.length}):\n`;
          json.data.warnings.slice(0, 10).forEach((w: string) => {
            resultText += `  - ${w}\n`;
          });
          if (json.data.warnings.length > 10) {
            resultText += `  ... and ${json.data.warnings.length - 10} more warnings\n`;
          }
          resultText += `\n`;
        }

        if (json.data.errors && json.data.errors.length > 0) {
          resultText += `❌ Errors (${json.data.errors.length}):\n`;
          json.data.errors.slice(0, 10).forEach((e: string) => {
            resultText += `  - ${e}\n`;
          });
          if (json.data.errors.length > 10) {
            resultText += `  ... and ${json.data.errors.length - 10} more errors\n`;
          }
        }
      }

      setUploadResult(resultText);
    } catch (e) {
      setUploadResult(`❌ Error: ${(e as Error).message}`);
    } finally {
      setUploading(false);
    }
  };

  const onUpdateCapacity = async () => {
    if (!sectionId) return;
    try {
      const res = (await apiFetch<Record<string, unknown>>(`/sections/${sectionId}/capacity`, {
        method: "PATCH",
        // apiFetch will JSON.stringify this body because content-type will be application/json
        body: { capacity: Number(capacity) } as unknown as BodyInit,
      })) as Record<string, unknown>;
      setCapResult(JSON.stringify(res));
    } catch (e) {
      setCapResult((e as Error).message);
    }
  };

  return (
    <div className="p-4 space-y-6">
      <h1 className="text-2xl font-semibold">Registrar Tools</h1>

      <section className="space-y-2">
        <h2 className="text-xl font-medium">Import UGRD Schedule PDF (PDF.js Parser)</h2>
        <div className="space-y-3">
          <div className="flex gap-2 items-center">
            <label className="flex items-center gap-2">
              Semester
              <select className="border p-1 rounded" value={semester} onChange={(e) => setSemester(e.target.value)}>
                <option value="fall-2025">Fall 2025 (202509)</option>
                <option value="spring-2026">Spring 2026 (202601)</option>
                <option value="summer-2025">Summer 2025 (202505)</option>
                <option value="winter-2025">Winter 2025 (202501)</option>
              </select>
            </label>
          </div>
          <div className="flex gap-2 items-center">
            <label className="flex items-center gap-2">
              Subjects (optional)
              <input
                className="border p-1 rounded"
                value={subjects}
                onChange={(e) => setSubjects(e.target.value)}
                placeholder="e.g., CSE,MAT,AMS"
              />
            </label>
            <span className="text-sm text-gray-600">Leave blank to import all subjects</span>
          </div>
          <div className="flex gap-2 items-center">
            <input type="file" accept=".pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
            <button
              className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 disabled:bg-gray-400"
              onClick={onUpload}
              disabled={!file || uploading}
            >
              {uploading ? "Uploading..." : "Upload & Import"}
            </button>
          </div>
        </div>
        {uploadResult && (
          <pre className="bg-gray-100 p-3 rounded whitespace-pre-wrap text-sm border">{uploadResult}</pre>
        )}
      </section>

      <section className="space-y-2">
        <h2 className="text-xl font-medium">Update Section Capacity</h2>
        <div className="flex gap-2 items-center">
          <label className="flex items-center gap-2">
            Section ID (5-digit)
            <input className="border p-1 rounded" value={sectionId} onChange={(e) => setSectionId(e.target.value)} />
          </label>
          <label className="flex items-center gap-2">
            New Capacity
            <input
              type="number"
              className="border p-1 rounded w-24"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </label>
          <button
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 disabled:bg-gray-400"
            onClick={onUpdateCapacity}
            disabled={!sectionId || !capacity}
          >
            Update
          </button>
        </div>
        {capResult && <pre className="bg-gray-100 p-3 rounded whitespace-pre-wrap text-sm border">{capResult}</pre>}
      </section>
    </div>
  );
}

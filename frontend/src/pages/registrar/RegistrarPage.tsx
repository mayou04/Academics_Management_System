import { useState } from "react";
import { apiFetch } from "@/lib/utils";

export default function RegistrarPage() {
  const [semester, setSemester] = useState("202509");
  const [file, setFile] = useState<File | null>(null);
  const [uploadResult, setUploadResult] = useState<string>("");
  const [sectionId, setSectionId] = useState("");
  const [capacity, setCapacity] = useState("");
  const [capResult, setCapResult] = useState<string>("");

  const onUpload = async () => {
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      // Use native fetch to ensure Content-Type is set to multipart/form-data with boundary
      const resp = await fetch(`/api/schedule/import?semester=${semester}`, {
        method: "POST",
        body: fd,
      });
      if (!resp.ok) {
        const txt = await resp.text();
        throw new Error(`HTTP ${resp.status}: ${txt}`);
      }
      const json = await resp.json();
      setUploadResult(JSON.stringify(json));
    } catch (e) {
      setUploadResult((e as Error).message);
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
        <h2 className="text-xl font-medium">Import UGRD Schedule PDF</h2>
        <div className="flex gap-2 items-center">
          <label className="flex items-center gap-2">
            Semester ID
            <input className="border p-1" value={semester} onChange={(e) => setSemester(e.target.value)} />
          </label>
          <input type="file" accept="application/pdf" onChange={(e) => setFile(e.target.files?.[0] || null)} />
          <button className="px-3 py-1 bg-blue-600 text-white rounded" onClick={onUpload} disabled={!file}>
            Upload
          </button>
        </div>
        {uploadResult && <pre className="bg-gray-100 p-2 whitespace-pre-wrap">{uploadResult}</pre>}
      </section>
    </div>
  );
}

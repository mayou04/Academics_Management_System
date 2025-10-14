import { Card } from "@/components/ui/card";

export default function UserDataImportSection() {
  return (
    <Card>
      <div className="p-6 space-y-2">
        <h2 className="text-lg font-semibold mb-1">User Data Import</h2>
        <p className="text-sm text-gray-600">Import user data from YAML file</p>
        {/* Placeholder for file input and button */}
        <div className="h-16 flex items-center justify-center text-gray-400">(Coming soon)</div>
      </div>
    </Card>
  );
}

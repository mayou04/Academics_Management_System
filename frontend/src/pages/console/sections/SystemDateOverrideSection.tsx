import { Card } from "@/components/ui/card";

export default function SystemDateOverrideSection() {
  return (
    <Card>
      <div className="p-6 space-y-2">
        <h2 className="text-lg font-semibold mb-1">System Date Override</h2>
        <p className="text-sm text-gray-600">Configure the system date function</p>
        {/* Placeholder for date override controls */}
        <div className="h-16 flex items-center justify-center text-gray-400">(Coming soon)</div>
      </div>
    </Card>
  );
}

import React, { useRef, useState } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";

export const FileInput = () => {
  const inputRef = useRef<HTMLInputElement>(null);
  const [fileName, setFileName] = useState("Browse... No file selected.");

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) {
      setFileName(file.name);
    } else {
      setFileName("Browse... No file selected.");
    }
  };

  const handleClick = () => {
    inputRef.current?.click();
  };

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" onClick={handleClick} className="flex-1 justify-start text-muted-foreground">
        {fileName}
      </Button>
      <Input type="file" ref={inputRef} onChange={handleFileChange} className="hidden" />
      <Button size="icon" variant="outline" onClick={handleClick}>
        <Upload className="h-4 w-4" />
      </Button>
    </div>
  );
};

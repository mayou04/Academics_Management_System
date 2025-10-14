import React, { useRef } from "react";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import { Upload } from "lucide-react";

interface FileInputProps {
  file: File | null;
  onFileChange: (file: File | null) => void;
  accept?: string;
}

export const FileInput = ({ file, onFileChange, accept = ".yaml,.yml" }: FileInputProps) => {
  const inputRef = useRef<HTMLInputElement>(null);

  const handleFileChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const selectedFile = event.target.files?.[0];
    onFileChange(selectedFile || null);
  };

  const handleClick = () => {
    inputRef.current?.click();
  };

  const fileName = file?.name || "Browse... No file selected.";

  return (
    <div className="flex items-center gap-2">
      <Button variant="outline" onClick={handleClick} className="flex-1 justify-start text-muted-foreground">
        {fileName}
      </Button>
      <Input type="file" ref={inputRef} onChange={handleFileChange} accept={accept} className="hidden" />
      <Button size="icon" variant="outline" onClick={handleClick}>
        <Upload className="h-4 w-4" />
      </Button>
    </div>
  );
};

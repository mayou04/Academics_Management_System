import { cn } from "@/lib/utils";

type CodeBlockProps = {
  code: string;
  className?: string;
};

/**
 * Tailwind code block for displaying inline or block code.
 * Accepts Tailwind color classes for text/bg color.
 */
const CodeBlock = ({ code, className }: CodeBlockProps) => {
  return (
    <pre className={cn("bg-muted rounded-md p-4 overflow-x-auto text-sm font-mono", className)}>
      <code>{code}</code>
    </pre>
  );
};

export default CodeBlock;

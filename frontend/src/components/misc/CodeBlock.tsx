import Paper from "@mui/material/Paper/Paper";
import type { ReactNode } from "react";

interface CodeBlockProps {
  children: ReactNode;
  colorClass?: string;
  sx?: object;
  multiline?: boolean;
}

/**
 * Hybrid MUI/Tailwind code block for displaying inline or block code.
 * - Uses MUI Paper for background, border radius, and padding.
 * - Accepts Tailwind color classes for text/bg color.
 * - Accepts sx prop for custom MUI styling.
 */
export default function CodeBlock({ children, colorClass, sx, multiline }: CodeBlockProps) {
  return (
    <Paper
      elevation={0}
      sx={{
        fontFamily: "monospace",
        fontSize: "1rem",
        px: 1,
        py: 0.5,
        borderRadius: 1,
        display: multiline ? "block" : "inline-block",
        bgcolor: "background.default",
        overflowX: "auto",
        ...sx,
      }}
      className={colorClass}
    >
      {multiline ? (
        <pre style={{ margin: 0, fontFamily: "inherit", whiteSpace: "pre-wrap", wordBreak: "break-word" }}>
          {children}
        </pre>
      ) : (
        children
      )}
    </Paper>
  );
}

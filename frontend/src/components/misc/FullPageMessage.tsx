import type { ReactNode } from "react";
import FullPageContainer from "@/components/FullPageContainer";
import { Button } from "@/components/ui/button";

interface FullPageMessageProps {
  title: string;
  message: string;
  buttonText?: string;
  onButtonClick?: () => void;
  children?: ReactNode;
}

const FullPageMessage = ({ title, message, buttonText, onButtonClick, children }: FullPageMessageProps) => (
  <FullPageContainer fullViewport>
    <div className="flex flex-col items-center justify-center h-screen text-center">
      <h1 className="text-2xl font-bold mb-2">{title}</h1>
      <p className="mb-4 text-muted-foreground">{message}</p>
      {buttonText && (
        <Button onClick={onButtonClick} className="mt-2">
          {buttonText}
        </Button>
      )}
      {children}
    </div>
  </FullPageContainer>
);

export default FullPageMessage;

import FullPageContainer from "@/components/FullPageContainer";
import { Button } from "@/components/ui/button";

type FullPageMessageProps = {
  title: string;
  message: string;
  buttonText?: string;
  onButtonClick?: () => void;
  children?: React.ReactNode;
};

const FullPageMessage = ({ title, message, buttonText, onButtonClick, children }: FullPageMessageProps) => {
  return (
    <FullPageContainer fullViewport>
      <div className="flex flex-col items-center justify-center w-full text-center">
        <h1 className="font-bold text-3xl md:text-5xl mb-2">{title}</h1>
        <p className="text-muted-foreground text-lg md:text-2xl mb-4">{message}</p>
        {children}
        {buttonText && onButtonClick && (
          <Button className="mt-4 text-lg px-8 py-3" onClick={onButtonClick}>
            {buttonText}
          </Button>
        )}
      </div>
    </FullPageContainer>
  );
};

export default FullPageMessage;

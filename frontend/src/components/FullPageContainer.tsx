interface FullPageContainerProps {
  children: React.ReactNode;
  fullViewport?: boolean;
}

const FullPageContainer = ({ children, fullViewport = false }: FullPageContainerProps) => {
  return (
    <div
      className={`min-h-screen h-screen w-full flex flex-col items-stretch justify-start bg-background p-0 ${fullViewport ? "fixed top-0 left-0 w-screen" : "relative"}`}
    >
      {children}
    </div>
  );
};

export default FullPageContainer;

import FullPageContainer from "@/components/FullPageContainer";
import DateController from "@/components/DateController";

const DateSettingsPage = () => {
  return (
    <FullPageContainer>
      <div className="container mx-auto py-8 px-4">
        <div className="mb-6">
          <h1 className="text-3xl font-bold">System Date Settings</h1>
          <p className="text-muted-foreground mt-2">
            Configure the system date for testing and administrative operations
          </p>
        </div>
        <DateController />
      </div>
    </FullPageContainer>
  );
};

export default DateSettingsPage;

import { useState, type SyntheticEvent } from "react";
import { Box, Tabs, Tab, Paper, Grid } from "@mui/material";
import FullPageContainer from "@/components/misc/FullPageContainer";
import { Person, School, History, BarChart, FindInPage } from "@mui/icons-material";
import ProfileHeader from "@/components/profile/ProfileHeader";
import AcademicInfoCard from "@/components/profile/AcademicInfoCard";
import HoldsCard from "@/components/profile/HoldsCard";
import NotificationsCard from "@/components/profile/NotificationsCard";

const ProfilePage = () => {
  const [tabValue, setTabValue] = useState(0);

  const handleTabChange = (_event: SyntheticEvent, newValue: number) => {
    setTabValue(newValue);
  };

  return (
    <FullPageContainer>
      <Box sx={{ flexGrow: 1, width: "100%" }}>
        <Paper elevation={0} sx={{ mb: 3 }}>
          <Tabs value={tabValue} onChange={handleTabChange} variant="scrollable" scrollButtons="auto">
            <Tab label="Overview" icon={<Person />} iconPosition="start" />
            <Tab label="Class Schedule" icon={<School />} iconPosition="start" />
            <Tab label="Academic History" icon={<History />} iconPosition="start" />
            <Tab label="Degree Status" icon={<BarChart />} iconPosition="start" />
            <Tab label="Audit Log" icon={<FindInPage />} iconPosition="start" />
          </Tabs>
        </Paper>

        {tabValue === 0 && (
          <Grid container spacing={3}>
            <Grid item xs={12}>
              <ProfileHeader />
            </Grid>
            <Grid item xs={12} md={5}>
              <AcademicInfoCard />
            </Grid>
            <Grid item xs={12} md={3.5}>
              <HoldsCard />
            </Grid>
            <Grid item xs={12} md={3.5}>
              <NotificationsCard />
            </Grid>
          </Grid>
        )}
        {/* Add content for other tabs here */}
      </Box>
    </FullPageContainer>
  );
};

export default ProfilePage;

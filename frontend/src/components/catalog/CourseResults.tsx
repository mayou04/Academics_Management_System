import { Box, Typography, Card, CardContent, Button } from "@mui/material";
import type { Course } from "@/types/course";

const CourseResults = ({ courses }: { courses: Course[] }) => {
  return (
    <Box>
      <Typography variant="h6" sx={{ mb: 2 }}>
        Search Results ({courses.length} Courses found)
      </Typography>
      {courses.map((course) => (
        <Card key={course.id} sx={{ mb: 2 }}>
          <CardContent>
            <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start" }}>
              <Box>
                <Typography variant="h5" component="div">
                  {course.id} - {course.name}
                </Typography>
                <Typography sx={{ mb: 1.5 }} color="text.secondary">
                  {course.credits} Credits
                </Typography>
                <Typography variant="body2" sx={{ mb: 2 }}>
                  {course.description}
                </Typography>
                <Typography variant="body2" sx={{ fontStyle: "italic" }}>
                  <span style={{ fontWeight: "bold" }}>Prerequisites:</span> {course.prerequisites}
                </Typography>
              </Box>
              <Button variant="contained" color="secondary" sx={{ flexShrink: 0, ml: 2, color: "text.primary" }}>
                CLASSIE Evals
              </Button>
            </Box>
          </CardContent>
        </Card>
      ))}
    </Box>
  );
};

export default CourseResults;

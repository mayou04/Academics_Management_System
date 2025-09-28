import { useState } from "react";
import { Box, Grid, TextField, FormControl, InputLabel, Select, MenuItem, Button, Typography } from "@mui/material";
import { Search, ClearAll } from "@mui/icons-material";

interface SearchFilters {
  subject: string;
  courseNumber: string;
  numberOperator: string;
  description: string;
  sbc: string;
}

const CourseSearchForm = ({ onSearch }: { onSearch: (filters: SearchFilters) => void }) => {
  const [filters, setFilters] = useState<SearchFilters>({
    subject: "CSE",
    courseNumber: "307",
    numberOperator: "gte",
    description: "",
    sbc: "Any",
  });

  const handleChange = (event: any) => {
    const { name, value } = event.target;
    setFilters((prev) => ({ ...prev, [name]: value }));
  };

  const handleSearch = () => {
    onSearch(filters);
  };

  const handleClear = () => {
    setFilters({
      subject: "",
      courseNumber: "",
      numberOperator: "is",
      description: "",
      sbc: "Any",
    });
  };

  return (
    <Box>
      <Typography variant="h6" gutterBottom>
        Course Search & Filters
      </Typography>
      <Grid container spacing={2} alignItems="flex-end">
        <Grid item xs={12} sm={2}>
          <TextField
            label="Subject"
            name="subject"
            value={filters.subject}
            onChange={handleChange}
            fullWidth
            variant="outlined"
          />
        </Grid>
        <Grid item xs={12} sm={2} sx={{ display: "flex" }}>
          <FormControl variant="outlined" sx={{ minWidth: 120, flex: 1 }}>
            <InputLabel>Operator</InputLabel>
            <Select value={filters.numberOperator} onChange={handleChange} name="numberOperator" label="Operator">
              <MenuItem value="is">is exactly</MenuItem>
              <MenuItem value="contains">contains</MenuItem>
              <MenuItem value="gte">greater than or equal to</MenuItem>
              <MenuItem value="lte">less than or equal to</MenuItem>
            </Select>
          </FormControl>
          <TextField
            label="Course Number"
            name="courseNumber"
            value={filters.courseNumber}
            onChange={handleChange}
            fullWidth
            variant="outlined"
            sx={{ flex: 1, ml: 1 }}
          />
        </Grid>
        <Grid item xs={12} sm={4}>
          <TextField
            label="Course Description"
            name="description"
            value={filters.description}
            onChange={handleChange}
            fullWidth
            variant="outlined"
          />
        </Grid>
        <Grid item xs={12} sm={4}>
          <FormControl variant="outlined" fullWidth>
            <InputLabel>SBC Categories</InputLabel>
            <Select value={filters.sbc} onChange={handleChange} name="sbc" label="SBC Categories">
              <MenuItem value="Any">Any</MenuItem>
              <MenuItem value="ARTS">ARTS</MenuItem>
              <MenuItem value="CER">CER</MenuItem>
              <MenuItem value="DIV">DIV</MenuItem>
              {/* Add other SBCs here */}
            </Select>
          </FormControl>
        </Grid>
        <Grid item xs={12} sx={{ display: "flex", justifyContent: "flex-end", gap: 1, mt: 2 }}>
          <Button variant="outlined" startIcon={<ClearAll />} onClick={handleClear}>
            Clear All Filters
          </Button>
          <Button variant="contained" color="primary" startIcon={<Search />} onClick={handleSearch}>
            Search
          </Button>
        </Grid>
      </Grid>
    </Box>
  );
};

export default CourseSearchForm;

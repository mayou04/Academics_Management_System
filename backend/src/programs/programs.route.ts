// should be much more specific meaning:
// declare major
// declare minor
// declare aoi

// idk about approvals though

/**
 * Program Declaration Routes (Student-facing)
POST /programs/major/declare - Declare a major

Body: { programCode, effectiveTerm? }
Validates 2-major limit, admission requirements, CEAS transfer rules
Creates a pending or approved declaration
POST /programs/minor/declare - Declare a minor

Body: { programCode, effectiveTerm? }
Validates 3-minor limit, admission requirements
Creates declaration
POST /programs/aoi/declare - Declare an area of interest

Body: { programCode }
Creates AOI declaration (no approval needed)
DELETE /programs/major/:programId/drop - Drop a major

Removes major declaration (may need advisor approval)
DELETE /programs/minor/:programId/drop - Drop a minor

Removes minor declaration
GET /programs/my-programs - Get current student's declared programs

Returns all majors, minors, AOIs for authenticated student
 */

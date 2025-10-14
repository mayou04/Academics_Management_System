# Testing MongoDB Connection & Data Import

## 🔍 Ways to Verify MongoDB Connection

### 1. Check Health Endpoint (Easiest)

Open in your browser or use curl:

```
http://localhost:8050/api/health
```

You should see a response like:

```json
{
  "success": true,
  "message": "Service is healthy",
  "data": {
    "status": "ok",
    "database": {
      "connected": true,
      "state": "connected",
      "name": "sam_db",
      "host": "localhost"
    },
    "timestamp": "2025-10-13T..."
  }
}
```

### 2. Check Database Stats in Console (Visual)

1. Start your dev servers: `pnpm dev`
2. Navigate to: `http://localhost:5173/console` (or wherever your frontend runs)
3. Go to the **"Data Import"** tab
4. You'll see a **Database Statistics** card at the top showing:
   - Database name
   - Number of collections
   - Document count per collection
5. Click **Refresh** button to update stats in real-time

### 3. Check Backend Logs

When you start the backend, look for these log messages:

```
✅ "MongoDB connected successfully" - Connection is working
❌ "Failed to connect to MongoDB" - Connection failed
```

### 4. Use MongoDB Compass (GUI Tool)

1. Download: https://www.mongodb.com/products/compass
2. Connect to: `mongodb://localhost:27017`
3. Select database: `sam_db`
4. Browse collections and documents visually

### 5. Use MongoDB Shell (Command Line)

```bash
mongosh
use sam_db
show collections
db.users.find().pretty()
```

## 📊 Testing Data Import

### Step-by-Step Test:

1. **Start MongoDB** (if not running):

   ```powershell
   mongod
   ```

2. **Start Dev Servers**:

   ```powershell
   pnpm dev
   ```

3. **Import Users**:
   - Go to Console page → Data Import tab
   - Under "User Data Import", click Browse
   - Select: `backend/src/data/sample/users1.yaml`
   - Click "Import User Data"
   - You should see a toast notification: "Successfully imported X users"

4. **Verify Import Worked**:

   **Option A - Database Stats Card** (easiest):
   - Look at the Database Statistics card
   - Click Refresh button
   - You should see a "users" collection with the count of imported documents

   **Option B - API Check**:

   ```
   GET http://localhost:8050/api/import/stats
   ```

   **Option C - MongoDB Compass**:
   - Open Compass → sam_db database
   - You should see a "users" collection
   - Click on it to view the documents

   **Option D - MongoDB Shell**:

   ```bash
   mongosh
   use sam_db
   db.users.countDocuments()  # Should show number of imported users
   db.users.find().pretty()    # View the actual documents
   ```

## 🎯 What to Look For After Import

### Successful Import:

- ✅ Toast notification shows "Successfully imported X users"
- ✅ Database stats show "users" collection with count > 0
- ✅ No error in console logs
- ✅ Can view data in MongoDB Compass or shell

### Failed Import:

- ❌ Toast shows error message
- ❌ Backend logs show errors
- ❌ No new collections appear in database stats

## 🔧 Troubleshooting

### "Database not connected" error:

1. Check if MongoDB is running: `mongod`
2. Check backend logs for connection errors
3. Verify `MONGODB_URI` in `.env` file (should be `mongodb://localhost:27017`)

### Import succeeds but no data visible:

1. Click Refresh in Database Stats card
2. Check if you're looking at the right database (`sam_db`)
3. Check backend logs for any errors during import

### TypeScript errors in frontend:

1. Restart TypeScript server: Ctrl+Shift+P → "TypeScript: Restart TS Server"
2. Restart dev server: `pnpm dev`

## 📝 Sample YAML Files to Test

Located in `backend/src/data/sample/`:

- ✅ `users1.yaml` - Users (registrars, advisors, instructors, students)
- ✅ `academic_calendar_Fall2025.yaml` - Academic calendar
- ✅ `graduation_requirements.yaml` - Graduation requirements
- ✅ `rooms1.yaml` - Room capacity data

## 🚀 Quick Verification Commands

```bash
# Check if MongoDB is running
mongosh --eval "db.serverStatus().ok"

# Count documents in users collection
mongosh sam_db --eval "db.users.countDocuments()"

# List all collections
mongosh sam_db --eval "db.getCollectionNames()"

# Check health endpoint
curl http://localhost:8050/api/health

# Check database stats
curl http://localhost:8050/api/import/stats
```

## 📈 Expected Results After First Import

After importing `users1.yaml`, you should see:

- **users** collection with ~6-10 documents (registrars, advisors, instructors, students)
- Each user document should have:
  - `_id` (MongoDB ObjectId)
  - `name`, `email`, `role`
  - Additional fields based on role (e.g., `level`, `academicUnit` for advisors)
  - `createdAt`, `updatedAt` timestamps

## 🎉 Success Indicators

You'll know everything is working when:

1. ✅ Health endpoint shows database.connected = true
2. ✅ Database Stats card displays your collections
3. ✅ Toast notifications appear on import
4. ✅ Document counts increase in MongoDB
5. ✅ No errors in backend console logs

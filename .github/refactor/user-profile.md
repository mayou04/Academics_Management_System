## User Profile Migration Checklist

### **Phase 1: Test Suite Setup** ✅ (Do First)
- [ ] Create test file: `backend/src/users/user.service.test.ts`
- [ ] Set up test infrastructure:
  ```typescript
  import { UserService } from './user.service';
  import { UserRepository } from './user.repository';
  describe('UserService', () => {
    let mockRepo: jest.Mocked<UserRepository>;
    let service: UserService;
    beforeEach(() => {
      mockRepo = {
        findById: jest.fn(),
        findByEmail: jest.fn(),
        update: jest.fn(),
        create: jest.fn(),
      } as any;
      service = new UserService(mockRepo);
    });
  });
  ```
- [ ] Write test cases for all existing user profile operations:
  - [ ] `getUserProfile()` - happy path (all info: standing, holds, waived conflicts, GPA/credits, class schedule by term, admission/degree status)
  - [ ] `getUserProfile()` - user not found
  - [ ] `updateUserProfile()` - successful update
  - [ ] `updateUserProfile()` - validation failure
  - [ ] `getAuditLog()` (role-based author masking)
  - [ ] `getRegistrationHolds()` (advisor/registrar scope)
  - [ ] Any other user-related service methods
- [ ] Run tests: `pnpm test users/user.service.test.ts`
- [ ] **All tests must pass before proceeding**

---

### **Phase 2: Type Architecture** 🏗️
- [ ] Audit current types in `types/user.types.ts`:
  - [ ] List all exported types
  - [ ] Identify which are DTOs (cross-boundary) vs internal models
- [ ] Create internal types file: `backend/src/users/user.models.ts`
  - [ ] Move backend-only types here (e.g., `UserModel`, database representations)
- [ ] Keep DTOs in shared types: `types/user.types.ts`
  - [ ] Should only contain: `UserProfileDTO`, `CreateUserDTO`, `UpdateUserDTO`, etc.
- [ ] If barrel file exists (`types/index.ts`):
  - [ ] Note all imports from it related to users
  - [ ] Prepare to delete in same commit as import refactoring

---

### **Phase 3: Zod Schemas** 🛡️
- [ ] Create `backend/src/users/user.schemas.ts`:
  ```typescript
  import { z } from 'zod';
  export const UserProfileDTOSchema = z.object({
    id: z.string().uuid(),
    email: z.string().email(),
    name: z.string().min(1),
    // ... other fields
  });
  export const UpdateUserProfileSchema = z.object({
    name: z.string().min(1).optional(),
    // ... updatable fields
  });
  ```
- [ ] Create validation middleware: `backend/src/middleware/validate.ts`
  ```typescript
  import { z } from 'zod';
  import { Request, Response, NextFunction } from 'express';
  export const validate = (schema: z.ZodSchema) => {
    return (req: Request, res: Response, next: NextFunction) => {
      try {
        req.body = schema.parse(req.body);
        next();
      } catch (error) {
        if (error instanceof z.ZodError) {
          res.status(400).json({ errors: error.errors });
        } else {
          next(error);
        }
      }
    };
  };
  ```

---

### **Phase 4: Import Refactoring** 🔄
**Critical: Do this atomically in one commit**
- [ ] Refactor `user.service.ts` imports:
  ```typescript
  // Old (if using barrel)
  import { UserProfileDTO } from '@app-types';
  // New
  import { UserProfileDTO } from '@app-types/user.types';
  import { UserModel } from './user.models';
  ```
- [ ] Refactor `user.router.ts` imports:
  ```typescript
  import { UserProfileDTO } from '@app-types/user.types';
  import { UpdateUserProfileSchema } from './user.schemas';
  import { validate } from '../../middleware/validate';
  ```
- [ ] Refactor frontend imports (in relevant components):
  ```typescript
  // Old
  import { UserProfileDTO } from '@app-types';
  // New
  import { UserProfileDTO } from '@app-types/user.types';
  ```
- [ ] If removing barrel file: Delete `types/index.ts` (only user-related exports)
- [ ] Run `pnpm run build` in both frontend and backend
- [ ] Fix any TypeScript errors
- [ ] **Commit atomically**: `git commit -m "feat(users): migrate types and abolish barrel imports"`

---

### **Phase 5: Service Layer Refactoring** 🧹
**Now you can safely refactor, tests are watching**
- [ ] Refactor `user.service.ts`:
  - [ ] Improve variable names
  - [ ] Remove "vibe coding" (magic strings, unclear logic)
  - [ ] Ensure proper error handling
  - [ ] Add JSDoc comments
- [ ] After each change, run: `pnpm test users/user.service.test.ts`
- [ ] All tests must continue passing

---

### **Phase 6: Router/Controller Integration** 🔌
- [ ] Update `user.router.ts` to use validation middleware:
  ```typescript
  router.get('/profile/:id', userController.getProfile);
  router.put('/profile/:id',
    validate(UpdateUserProfileSchema),
    userController.updateProfile
  );
  ```
- [ ] Ensure controller methods use the refactored service
- [ ] Test all endpoints manually or with integration tests

---

### **Phase 7: Verification** ✅
- [ ] Run full test suite: `pnpm test`
- [ ] Run type checking: `pnpm run type-check` (or `tsc --noEmit`)
- [ ] Manual smoke test in dev environment:
  - [ ] Get user profile (all info, holds, GPA, schedule, degree status)
  - [ ] Update user profile
  - [ ] Verify database changes
  - [ ] Check audit log (role-based masking)
  - [ ] Check frontend still works with new imports
- [ ] **If all pass**: User Profile migration complete! 🎉

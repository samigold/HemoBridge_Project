import express from 'express';
import { UserController } from './user.controller';
import { validateSession } from 'src/shared/middleware/validate-session.middleware';
import { validateAccess } from 'src/shared/middleware/access.middleware';
import { USER_ROLE } from 'src/shared/constants/user-role.enum';
import { applyAsyncHandler } from 'src/shared/middleware/async-handler.middleware';

const UserRoutes = express.Router();

UserRoutes.post("/register/care-giver", UserController.registerCareGiver);
UserRoutes.post("/register/donor", UserController.registerDonor);
UserRoutes.post("/register/admin", validateSession, validateAccess(USER_ROLE.ADMIN), UserController.registerAdmin);
UserRoutes.post("/register/facility-staff", validateSession, validateAccess(USER_ROLE.ADMIN, USER_ROLE.FACILITY_STAFF), UserController.registerFacilityStaff);

applyAsyncHandler(UserRoutes);
export default UserRoutes;
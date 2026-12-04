import { Router } from "express";
import { authenticate } from "../../middlewares/authenticate.js";
import { authorizeRole } from "../../middlewares/authorize-role.js";
import {
  approveContractorRegistrationController,
  changeOwnNameController,
  changeOwnPasswordController,
  confirmOwnEmailChangeController,
  createContractorAccountController,
  createGuardAccountController,
  getPendingContractorRegistrationsController,
  getUsersDirectoryController,
  rejectContractorRegistrationController,
  requestOwnEmailChangeController,
  submitContractorRegistrationController,
} from "./users.controller.js";

const router = Router();

router.post("/register/contractors", submitContractorRegistrationController);

router.get(
  "/users",
  authenticate,
  authorizeRole("ADMIN"),
  getUsersDirectoryController,
);

router.patch("/users/me/name", authenticate, changeOwnNameController);
router.patch("/users/me/password", authenticate, changeOwnPasswordController);
router.post(
  "/users/me/email/request",
  authenticate,
  requestOwnEmailChangeController,
);
router.post(
  "/users/me/email/confirm",
  authenticate,
  confirmOwnEmailChangeController,
);

router.get(
  "/users/contractors/pending",
  authenticate,
  authorizeRole("ADMIN"),
  getPendingContractorRegistrationsController,
);
router.patch(
  "/users/contractors/:userId/approve",
  authenticate,
  authorizeRole("ADMIN"),
  approveContractorRegistrationController,
);
router.delete(
  "/users/contractors/:userId/pending",
  authenticate,
  authorizeRole("ADMIN"),
  rejectContractorRegistrationController,
);

router.post(
  "/users/contractors",
  authenticate,
  authorizeRole("ADMIN"),
  createContractorAccountController,
);

router.post(
  "/users/guards",
  authenticate,
  authorizeRole("ADMIN"),
  createGuardAccountController,
);

export { router as usersRoutes };

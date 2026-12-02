import express from 'express';
import {
    AdminLogin, AdminRegister, DeleteUserAccount, ResetPassword, SendPasswordResetOtp,
    SendProfileEmailChangeOtp, SendProfileEmailOtp, SendRegistrationEmailOtp, UpdateUserData, UpdateUserPassword,
    VerifyPasswordResetOtp, VerifyProfileEmailChangeOtp, VerifyProfileEmailOtp, VerifyRegistrationEmailOtp, VerifyUserPassword
} from '../controller/AdminAuthController.js';
import authenticateToken from '../middlewares/verifyToken.js';

const AuthAdminRoute = express.Router();

AuthAdminRoute.post("/register", AdminRegister);
AuthAdminRoute.post("/send-registration-otp", SendRegistrationEmailOtp);
AuthAdminRoute.post("/verify-registration-otp", VerifyRegistrationEmailOtp);
AuthAdminRoute.post("/send-profile-email-otp", authenticateToken, SendProfileEmailOtp);
AuthAdminRoute.post("/verify-profile-email-otp", authenticateToken, VerifyProfileEmailOtp);
AuthAdminRoute.post("/send-profile-email-change-otp", authenticateToken, SendProfileEmailChangeOtp);
AuthAdminRoute.post("/verify-profile-email-change-otp", authenticateToken, VerifyProfileEmailChangeOtp);
AuthAdminRoute.post("/send-password-reset-otp", SendPasswordResetOtp);
AuthAdminRoute.post("/verify-password-reset-otp", VerifyPasswordResetOtp);
AuthAdminRoute.post("/reset-password", ResetPassword);
AuthAdminRoute.post("/login", AdminLogin);
AuthAdminRoute.put("/updateUserData", authenticateToken, UpdateUserData);
AuthAdminRoute.put("/updateUserPassword", authenticateToken, UpdateUserPassword);
AuthAdminRoute.post("/verifypassword", authenticateToken, VerifyUserPassword);
AuthAdminRoute.delete("/deleteuseraccount", authenticateToken, DeleteUserAccount);

export default AuthAdminRoute;
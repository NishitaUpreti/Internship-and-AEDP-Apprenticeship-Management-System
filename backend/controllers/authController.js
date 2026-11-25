const crypto = require("crypto");
const bcrypt = require("bcryptjs");
const User = require("../models/User");
const EmailVerification = require("../models/EmailVerification");
const EmployerAccessRequest = require("../models/EmployerAccessRequest");
const StaffAccessRequest = require("../models/StaffAccessRequest");
const AccountInvitation = require("../models/AccountInvitation");
const Employer = require("../models/Employer");
const { sendOtpEmail } = require("../services/emailService");
const { generateToken } = require("../utils/jwt");
const {
    ROLE_USER_TYPE_MAP,
    ROLE_PERMISSIONS,
    normalizeSignupRole,
    ALLOWED_PUBLIC_SIGNUP_ROLES
} = require("../config/roles");

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const { getDemoConnection } = require("../config/demoDatabase");
const { getDemoStudentModel } = require("../models/demo/DemoStudent");

function maskEmail(emailStr) {
    if (!emailStr || typeof emailStr !== "string") return "";
    const [local, domain] = emailStr.split("@");
    if (!domain) return emailStr;
    if (local.length <= 2) {
        return `${local[0]}*@${domain}`;
    }
    const maskedLength = Math.max(3, local.length - 2);
    return `${local[0]}${"*".repeat(maskedLength)}${local[local.length - 1]}@${domain}`;
}

/**
 * POST /api/auth/demo-student/request-code
 * Simulates dispatching a one-time verification code to student's demo email
 */
async function requestDemoVerificationCode(req, res) {
    try {
        const { registrationNumber } = req.body;
        const trimmed = (registrationNumber || "").trim();

        if (!/^124\d{5}$/.test(trimmed)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Registration number must be an 8-digit numeric string starting with 124 (e.g. 12429384)."
            });
        }

        // Anti-impersonation: Check if an account already claimed this registration number
        const existingClaim = await User.findOne({ universityId: trimmed });
        if (existingClaim) {
            return res.status(409).json({
                success: false,
                message: "Security Notice: An account with this registration number has already been registered. Impersonation of existing student accounts is prohibited."
            });
        }

        const conn = await getDemoConnection();
        const DemoStudent = getDemoStudentModel(conn);
        const record = await DemoStudent.findOne({ registrationNumber: trimmed });

        if (!record) {
            return res.status(404).json({
                success: false,
                message: `No simulated student record found for registration number: ${trimmed}.`
            });
        }

        if (record.academicStatus !== "ACTIVE") {
            return res.status(400).json({
                success: false,
                message: `Simulated student status is '${record.academicStatus}'. Only ACTIVE students are eligible for internship registration.`,
                academicStatus: record.academicStatus
            });
        }

        const masked = maskEmail(record.email);
        const isDev = process.env.NODE_ENV !== "production";

        // Development-only terminal log for local developer testing when SMTP is not configured
        if (isDev) {
            console.log(`[DEV SIMULATION] Student Verification Code for Reg ${record.registrationNumber} (${masked}): ${record.demoVerificationCode}`);
        }

        const responsePayload = {
            success: true,
            message: isDev
                ? "Simulated verification code generated for demonstration purposes."
                : `Verification code sent to student's institutional email address (${masked}).`,
            isDemo: true,
            dataSource: "SIMULATED",
            verificationNotice: "⚠️ DEMO SIMULATION ONLY: This is a demonstration verification mechanism. Not official university identity verification.",
            registrationNumber: record.registrationNumber,
            maskedEmail: masked,
            branch: record.branch,
            simulationDisclaimer: "In production, this code is delivered exclusively to the student's institutional email address."
        };

        // Never expose verification codes in production responses
        if (isDev) {
            responsePayload.demoVerificationCode = record.demoVerificationCode;
        }

        return res.status(200).json(responsePayload);
    } catch (error) {
        console.error("requestDemoVerificationCode error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to generate simulated verification code.",
            error: error.message
        });
    }
}

/**
 * GET /api/auth/demo-student/:registrationNumber
 * Looks up simulated academic details with identity protection
 */
async function lookupDemoStudent(req, res) {
    try {
        const { registrationNumber } = req.params;
        const trimmed = (registrationNumber || "").trim();

        if (!/^124\d{5}$/.test(trimmed)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Registration number must be an 8-digit numeric string starting with 124 (e.g. 12429384)."
            });
        }

        const conn = await getDemoConnection();
        const DemoStudent = getDemoStudentModel(conn);
        const record = await DemoStudent.findOne({ registrationNumber: trimmed });

        if (!record) {
            return res.status(404).json({
                success: false,
                message: `No simulated student record found for registration number: ${trimmed}.`
            });
        }

        if (record.academicStatus !== "ACTIVE") {
            return res.status(400).json({
                success: false,
                message: `Simulated student status is '${record.academicStatus}'. Only ACTIVE students are eligible for internship registration.`,
                academicStatus: record.academicStatus
            });
        }

        const masked = maskEmail(record.email);
        const providedCode = (req.query.code || req.headers["x-demo-code"] || "").trim();

        // If no code is provided, return protected masked summary to prevent enumeration
        if (!providedCode) {
            return res.status(200).json({
                success: true,
                requiresVerificationCode: true,
                message: "Simulated student record located. To protect academic privacy and prevent enumeration, provide demo verification code to view full academic details.",
                isDemo: true,
                dataSource: "SIMULATED",
                verificationNotice: "⚠️ DEMO SIMULATION ONLY: Demonstration verification mechanism.",
                student: {
                    registrationNumber: record.registrationNumber,
                    maskedEmail: masked,
                    branch: record.branch,
                    academicStatus: record.academicStatus,
                    isDemo: true,
                    dataSource: "SIMULATED"
                }
            });
        }

        // Verify code
        if (providedCode !== record.demoVerificationCode) {
            return res.status(401).json({
                success: false,
                message: "Security Error: Invalid demo verification code. Knowing a registration number alone is insufficient to access student academic records."
            });
        }

        return res.status(200).json({
            success: true,
            message: "Simulated student academic details verified successfully.",
            isDemo: true,
            dataSource: "SIMULATED",
            verificationNotice: "⚠️ DEMO SIMULATION ONLY: Verified for demonstration purposes only. Not official university identity verification.",
            student: {
                registrationNumber: record.registrationNumber,
                fullName: record.fullName,
                email: record.email,
                maskedEmail: masked,
                branch: record.branch,
                semester: record.semester,
                cgpa: record.cgpa,
                academicStatus: record.academicStatus,
                admissionYear: record.admissionYear,
                isDemo: true,
                dataSource: "SIMULATED"
            }
        });
    } catch (error) {
        console.error("lookupDemoStudent error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to query simulated university database.",
            error: error.message
        });
    }
}

/**
 * POST /api/auth/student/initiate-verification
 * Step 1 & 2: Student enters Registration Number -> Backend retrieves university email -> Sends OTP
 */
async function initiateStudentVerification(req, res) {
    try {
        const { registrationNumber } = req.body;
        const trimmed = String(registrationNumber || "").trim();

        if (!trimmed) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Registration number is required."
            });
        }

        if (!/^124\d{5}$/.test(trimmed)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Registration number must be an 8-digit numeric string starting with 124 (e.g. 12429384)."
            });
        }

        // Check if an account already exists with this registration number
        const existingClaim = await User.findOne({ universityId: trimmed });
        if (existingClaim) {
            return res.status(409).json({
                success: false,
                message: `An account with registration number ${trimmed} has already been registered. Please log in instead.`
            });
        }

        // Search trusted simulated university database
        const conn = await getDemoConnection();
        const DemoStudent = getDemoStudentModel(conn);
        const studentRecord = await DemoStudent.findOne({ registrationNumber: trimmed });

        if (!studentRecord) {
            return res.status(404).json({
                success: false,
                message: "Student record not found. Please check your registration number or contact the university."
            });
        }

        // Check if registered email exists and is valid
        if (!studentRecord.email || !studentRecord.email.trim() || !EMAIL_REGEX.test(studentRecord.email.trim())) {
            return res.status(400).json({
                success: false,
                message: "Your university email record is unavailable. Please contact the university administration."
            });
        }

        // Check if student status is ACTIVE
        if (studentRecord.academicStatus && studentRecord.academicStatus !== "ACTIVE") {
            return res.status(400).json({
                success: false,
                message: `Student academic status is '${studentRecord.academicStatus}'. Only ACTIVE students are eligible for registration.`,
                academicStatus: studentRecord.academicStatus
            });
        }

        const normalizedEmail = studentRecord.email.toLowerCase().trim();

        // Check if an account already exists with this email address
        const existingEmailUser = await User.findOne({ email: normalizedEmail });
        if (existingEmailUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this university email address already exists. Please log in instead."
            });
        }

        // Check resend cooldown
        const existingVerification = await EmailVerification.findOne({ registrationNumber: trimmed });
        if (existingVerification && existingVerification.resendCooldownUntil && existingVerification.resendCooldownUntil > new Date()) {
            const cooldownSeconds = Math.ceil((existingVerification.resendCooldownUntil.getTime() - Date.now()) / 1000);
            return res.status(429).json({
                success: false,
                message: `Please wait ${cooldownSeconds} seconds before requesting a new verification code.`,
                cooldownSeconds
            });
        }

        // Cryptographically secure 6-digit OTP
        const otp = crypto.randomInt(100000, 1000000).toString();
        const jwtSecret = process.env.JWT_SECRET || "default_jwt_secret";
        const otpHash = crypto.createHash("sha256").update(`${trimmed}:${otp}:${jwtSecret}`).digest("hex");

        const expiresAt = new Date(Date.now() + 5 * 60 * 1000); // 5 minutes
        const resendCooldownUntil = new Date(Date.now() + 60 * 1000); // 60 seconds

        await EmailVerification.findOneAndUpdate(
            { registrationNumber: trimmed },
            {
                registrationNumber: trimmed,
                email: normalizedEmail,
                otpHash,
                expiresAt,
                attempts: 0,
                maxAttempts: 5,
                lastSentAt: new Date(),
                resendCooldownUntil,
                isVerified: false,
                verifiedAt: null,
                verificationToken: null,
                tokenExpiresAt: null,
                academicProfile: null
            },
            { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true }
        );

        // Dispatch email via Nodemailer email service
        const emailResult = await sendOtpEmail({
            to: normalizedEmail,
            otp,
            studentName: studentRecord.fullName
        });

        if (!emailResult.success) {
            // Remove the pending verification since email dispatch failed
            await EmailVerification.deleteOne({ registrationNumber: trimmed });

            if (emailResult.status === "SMTP_CONFIGURATION_MISSING") {
                return res.status(503).json({
                    success: false,
                    message: "Email service is not configured. Please contact the administrator.",
                    deliveryStatus: "SMTP_CONFIGURATION_MISSING"
                });
            }

            return res.status(502).json({
                success: false,
                message: "We could not send your verification email. Please try again later.",
                deliveryStatus: emailResult.status || "SMTP_FAILURE"
            });
        }

        if (emailResult.status === "DEVELOPMENT_SIMULATION_ONLY" && process.env.NODE_ENV !== "production") {
            console.log(`[DEV OTP SIMULATION] Verification OTP for student ${trimmed} (${normalizedEmail}): ${otp} [Simulation mode active; email NOT sent to actual inbox]`);
        } else if (emailResult.status === "REAL_SMTP_EMAIL_SENT" && process.env.NODE_ENV !== "production") {
            console.log(`[REAL SMTP DISPATCH] Verification OTP accepted by SMTP provider for student ${trimmed} (${normalizedEmail}) - MessageId: ${emailResult.messageId}`);
        }

        const maskedEmail = maskEmail(normalizedEmail);

        return res.status(200).json({
            success: true,
            message: "Verification code sent to your university-registered email.",
            maskedEmail,
            cooldownSeconds: 60,
            deliveryStatus: emailResult.status
        });
    } catch (error) {
        console.error("initiateStudentVerification error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to initiate student verification.",
            error: error.message
        });
    }
}

/**
 * POST /api/auth/student/verify-otp
 * Step 4 & 5: Student enters OTP -> Backend validates OTP -> Returns verification token & academic details
 */
async function verifyStudentOtp(req, res) {
    try {
        const { registrationNumber, otp } = req.body;
        const trimmedReg = String(registrationNumber || "").trim();
        const trimmedOtp = String(otp || "").trim();

        if (!trimmedReg || !trimmedOtp) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Registration number and 6-digit verification code are required."
            });
        }

        if (!/^124\d{5}$/.test(trimmedReg)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Registration number must be an 8-digit numeric string starting with 124."
            });
        }

        if (!/^\d{6}$/.test(trimmedOtp)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Verification code must be a 6-digit number."
            });
        }

        const verificationRecord = await EmailVerification.findOne({ registrationNumber: trimmedReg });

        if (!verificationRecord) {
            return res.status(400).json({
                success: false,
                message: "No pending verification found for this registration number. Please request a verification code."
            });
        }

        // Check maximum attempts limit
        if (verificationRecord.attempts >= verificationRecord.maxAttempts) {
            return res.status(429).json({
                success: false,
                message: "Maximum verification attempts exceeded. Please request a new verification code."
            });
        }

        // Check expiration
        if (verificationRecord.expiresAt < new Date()) {
            return res.status(400).json({
                success: false,
                message: "Verification code has expired. Please request a new code."
            });
        }

        // If already verified and has active token, return it
        if (verificationRecord.isVerified && verificationRecord.verificationToken && verificationRecord.tokenExpiresAt > new Date()) {
            return res.status(200).json({
                success: true,
                message: "Student identity already verified.",
                verificationToken: verificationRecord.verificationToken,
                student: verificationRecord.academicProfile
            });
        }

        // Increment attempts counter
        verificationRecord.attempts += 1;

        const jwtSecret = process.env.JWT_SECRET || "default_jwt_secret";
        const candidateHash = crypto.createHash("sha256").update(`${trimmedReg}:${trimmedOtp}:${jwtSecret}`).digest("hex");

        if (candidateHash !== verificationRecord.otpHash) {
            await verificationRecord.save();
            const remainingAttempts = Math.max(0, verificationRecord.maxAttempts - verificationRecord.attempts);
            return res.status(400).json({
                success: false,
                message: remainingAttempts > 0
                    ? `Invalid verification code. ${remainingAttempts} attempt(s) remaining.`
                    : "Invalid verification code. Maximum attempts reached. Please request a new code.",
                remainingAttempts
            });
        }

        // Match succeeded!
        // Single-use: invalidate OTP hash
        verificationRecord.otpHash = null;
        verificationRecord.isVerified = true;
        verificationRecord.verifiedAt = new Date();

        // Generate secure short-lived token (valid for 30 minutes)
        const verificationToken = crypto.randomBytes(32).toString("hex");
        verificationRecord.verificationToken = verificationToken;
        verificationRecord.tokenExpiresAt = new Date(Date.now() + 30 * 60 * 1000);

        // Retrieve trusted academic record
        const conn = await getDemoConnection();
        const DemoStudent = getDemoStudentModel(conn);
        const studentRecord = await DemoStudent.findOne({ registrationNumber: trimmedReg });

        if (!studentRecord) {
            return res.status(404).json({
                success: false,
                message: "Student academic record not found."
            });
        }

        const academicProfile = {
            name: studentRecord.fullName,
            registrationNumber: studentRecord.registrationNumber,
            email: studentRecord.email,
            branch: studentRecord.branch,
            department: studentRecord.department || studentRecord.branch,
            semester: studentRecord.semester,
            cgpa: studentRecord.currentCgpa !== undefined ? studentRecord.currentCgpa : studentRecord.cgpa,
            academicStatus: studentRecord.academicStatus
        };

        verificationRecord.academicProfile = academicProfile;
        await verificationRecord.save();

        return res.status(200).json({
            success: true,
            message: "OTP verified successfully. Academic profile retrieved.",
            verificationToken,
            student: academicProfile
        });
    } catch (error) {
        console.error("verifyStudentOtp error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to verify student OTP.",
            error: error.message
        });
    }
}

/**
 * GET /api/auth/student/verified-details
 * Securely returns academic details for a verified registration number using verification token
 */
async function getVerifiedStudentDetails(req, res) {
    try {
        const token = req.query.token || req.headers["x-verification-token"];
        const registrationNumber = req.query.registrationNumber || req.headers["x-registration-number"];

        if (!token || !registrationNumber) {
            return res.status(400).json({
                success: false,
                message: "Verification token and registration number are required."
            });
        }

        const record = await EmailVerification.findOne({
            registrationNumber: String(registrationNumber).trim(),
            verificationToken: String(token).trim(),
            isVerified: true
        });

        if (!record || record.tokenExpiresAt < new Date()) {
            return res.status(403).json({
                success: false,
                message: "Invalid or expired verification session."
            });
        }

        return res.status(200).json({
            success: true,
            student: record.academicProfile
        });
    } catch (error) {
        console.error("getVerifiedStudentDetails error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve verified student details.",
            error: error.message
        });
    }
}

/**
 * POST /api/auth/signup
 * Registers a new P15 user
 */
async function signup(req, res) {
    try {
        let {
            name,
            firstName,
            lastName,
            email,
            password,
            confirmPassword,
            role,
            universityId,
            department
        } = req.body;

        // Resolve name if split into firstName / lastName
        let fullName = name;
        if (!fullName && (firstName || lastName)) {
            fullName = [firstName, lastName].filter(Boolean).join(" ").trim();
        }

        // Validate and normalize role - CRITICAL SECURITY ENFORCEMENT
        let assignedRole = "STUDENT";
        if (role) {
            const normalized = normalizeSignupRole(role);
            if (!normalized || normalized !== "STUDENT") {
                return res.status(403).json({
                    success: false,
                    message: "Security Violation: Public self-registration is strictly restricted to students through university verification. Employers and institutional staff must submit an access request.",
                    allowedRoles: ["Student"]
                });
            }
            assignedRole = normalized;
        }

        // Validate password fields
        if (!password) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Password is required."
            });
        }

        if (password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Password must be at least 6 characters long."
            });
        }

        if (confirmPassword && password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Passwords do not match."
            });
        }

        // Validate and retrieve simulated university record if student
        let demoRecord = null;
        let verificationRecordToDelete = null;
        let normalizedEmail = email ? email.toLowerCase().trim() : "";
        const candidateRegNo = (req.body.registrationNumber || req.body.universityId || req.body.demoRegistrationNumber || "").trim();
        const candidateCode = (req.body.demoVerificationCode || "").trim();
        const candidateToken = (req.body.verificationToken || "").trim();

        if (assignedRole === "STUDENT") {
            if (!candidateRegNo || !/^124\d{5}$/.test(candidateRegNo)) {
                return res.status(400).json({
                    success: false,
                    message: "Validation Error: Registration number must be an 8-digit numeric string starting with 124 (e.g. 12429384)."
                });
            }

            // Anti-Impersonation Check: Ensure registration number is not already registered
            const existingClaim = await User.findOne({ universityId: candidateRegNo });
            if (existingClaim) {
                return res.status(409).json({
                    success: false,
                    message: `Registration rejected: An account with registration number ${candidateRegNo} has already been registered. Student impersonation is prohibited.`
                });
            }

            if (candidateToken) {
                // University-based OTP verification token flow
                const vRecord = await EmailVerification.findOne({
                    registrationNumber: candidateRegNo,
                    verificationToken: candidateToken,
                    isVerified: true
                });

                if (!vRecord || !vRecord.tokenExpiresAt || vRecord.tokenExpiresAt < new Date()) {
                    return res.status(403).json({
                        success: false,
                        message: "Security Error: Valid student OTP verification token is required to register."
                    });
                }

                // Strictly lock student details from the verified academic profile
                if (vRecord.academicProfile) {
                    fullName = vRecord.academicProfile.name;
                    normalizedEmail = vRecord.academicProfile.email.toLowerCase().trim();
                    department = vRecord.academicProfile.branch || vRecord.academicProfile.department;
                } else {
                    normalizedEmail = vRecord.email.toLowerCase().trim();
                }

                universityId = candidateRegNo;
                demoRecord = {
                    registrationNumber: candidateRegNo,
                    fullName,
                    branch: department
                };
                verificationRecordToDelete = vRecord;
            } else if (candidateCode) {
                // Legacy demo verification code flow
                try {
                    const conn = await getDemoConnection();
                    const DemoStudent = getDemoStudentModel(conn);
                    demoRecord = await DemoStudent.findOne({ registrationNumber: candidateRegNo });

                    if (!demoRecord) {
                        return res.status(404).json({
                            success: false,
                            message: `Validation Error: No simulated student record found for registration number: ${candidateRegNo}.`
                        });
                    }

                    if (demoRecord.academicStatus !== "ACTIVE") {
                        return res.status(400).json({
                            success: false,
                            message: `Registration rejected: Simulated student record status is '${demoRecord.academicStatus}'. Only ACTIVE students are eligible for internship registration.`
                        });
                    }

                    if (candidateCode !== demoRecord.demoVerificationCode) {
                        return res.status(401).json({
                            success: false,
                            message: `Verification Error: Invalid demo verification code for registration number ${candidateRegNo}. Identity verification failed.`
                        });
                    }

                    fullName = demoRecord.fullName;
                    department = demoRecord.branch;
                    universityId = candidateRegNo;
                } catch (demoErr) {
                    console.error("Demo student lookup error during signup:", demoErr);
                    return res.status(500).json({
                        success: false,
                        message: "Failed to verify registration against simulated university database.",
                        error: demoErr.message
                    });
                }
            } else {
                return res.status(400).json({
                    success: false,
                    message: "Validation Error: Student verification is required before registration."
                });
            }
        }

        // Validate required fields (name, email)
        if (!fullName || !fullName.trim()) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Full name is required."
            });
        }

        if (fullName.trim().length < 2 || fullName.trim().length > 100) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Name must be between 2 and 100 characters."
            });
        }

        if (!normalizedEmail) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Email is required."
            });
        }

        if (!EMAIL_REGEX.test(normalizedEmail)) {
            return res.status(400).json({
                success: false,
                message: "Validation Error: Please provide a valid email address."
            });
        }

        // Check for existing email in MongoDB
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            return res.status(409).json({
                success: false,
                message: "An account with this email address already exists. Please login instead."
            });
        }

        // Hash the password securely
        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        // Derive userType based on trust boundary (INTERNAL vs EXTERNAL)
        const userType = ROLE_USER_TYPE_MAP[assignedRole] || "INTERNAL";

        const resolvedUniversityId = demoRecord ? demoRecord.registrationNumber : (universityId ? universityId.trim() : (userType === "INTERNAL" ? `UNIV-${Date.now()}-${Math.floor(Math.random() * 1000)}` : undefined));
        const resolvedExternalRef = req.body.externalIdentityRef ? req.body.externalIdentityRef.trim() : (userType === "EXTERNAL" ? `EXT-${Date.now()}-${Math.floor(Math.random() * 1000)}` : undefined);

        // Create user in MongoDB
        const newUser = await User.create({
            name: fullName.trim(),
            email: normalizedEmail,
            passwordHash,
            role: assignedRole,
            userType,
            universityId: resolvedUniversityId,
            externalIdentityRef: resolvedExternalRef,
            department: department ? department.trim() : undefined,
            isActive: true,
            accountStatus: "ACTIVE"
        });

        // If verified via OTP token, consume the token so it cannot be reused
        if (verificationRecordToDelete) {
            await EmailVerification.deleteOne({ _id: verificationRecordToDelete._id });
        }

        // Generate authentication token
        const token = generateToken(newUser);

        return res.status(201).json({
            success: true,
            message: "User registered successfully.",
            token,
            user: newUser.toJSON()
        });
    } catch (error) {
        console.error("Signup error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to register user due to an internal server error.",
            error: error.message
        });
    }
}

/**
 * POST /api/auth/login
 * Authenticates existing P15 users
 */
async function login(req, res) {
    try {
        const { email, password } = req.body;

        // Validate input fields
        if (!email || !password) {
            return res.status(400).json({
                success: false,
                message: "Please provide both email and password."
            });
        }

        const normalizedEmail = email.toLowerCase().trim();

        // Find user by email, explicitly including passwordHash for verification
        const user = await User.findOne({ email: normalizedEmail }).select("+passwordHash");

        // Invalid credentials if user not found
        if (!user) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // Verify password
        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            return res.status(401).json({
                success: false,
                message: "Invalid email or password."
            });
        }

        // Handle inactive or blocked accounts
        if (!user.isActive) {
            return res.status(403).json({
                success: false,
                message: "Your account is deactivated or blocked. Please contact an administrator."
            });
        }

        // Update last login timestamp without triggering full validation on legacy fields
        await User.findByIdAndUpdate(user._id, { $set: { lastLogin: new Date() } });

        // Generate authentication token
        const token = generateToken(user);

        return res.status(200).json({
            success: true,
            message: "Login successful.",
            token,
            user: user.toJSON()
        });
    } catch (error) {
        console.error("Login error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to authenticate user due to an internal server error.",
            error: error.message
        });
    }
}

/**
 * GET /api/auth/me
 * Returns authenticated user information and permissions
 */
async function getMe(req, res) {
    try {
        const user = req.user;
        const permissions = ROLE_PERMISSIONS[user.role] || [];

        let demoAcademicRecord = null;
        if (user.role === "STUDENT" && user.universityId && /^124\d{5}$/.test(user.universityId)) {
            try {
                const conn = await getDemoConnection();
                const DemoStudent = getDemoStudentModel(conn);
                const rec = await DemoStudent.findOne({ registrationNumber: user.universityId });
                if (rec) {
                    demoAcademicRecord = {
                        registrationNumber: rec.registrationNumber,
                        fullName: rec.fullName,
                        branch: rec.branch,
                        semester: rec.semester,
                        cgpa: rec.cgpa,
                        academicStatus: rec.academicStatus,
                        admissionYear: rec.admissionYear,
                        isDemo: true,
                        dataSource: "SIMULATED"
                    };
                }
            } catch (demoErr) {
                console.error("Error retrieving demo academic record in getMe:", demoErr.message);
            }
        }

        return res.status(200).json({
            success: true,
            user: user.toJSON(),
            permissions,
            demoAcademicRecord
        });
    } catch (error) {
        console.error("getMe error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to fetch user profile.",
            error: error.message
        });
    }
}

/**
 * PUT /api/auth/profile
 * Allows user to update basic profile info while preventing role tampering
 */
async function updateProfile(req, res) {
    try {
        const user = req.user;
        const { name, universityId, department } = req.body;

        // Security check: students cannot alter academic records retrieved from simulated database
        if (user.role === "STUDENT") {
            if (universityId !== undefined && universityId.trim() !== user.universityId) {
                return res.status(403).json({
                    success: false,
                    message: "Security Error: University registration number cannot be altered on an existing account."
                });
            }
            if (user.universityId && /^124\d{5}$/.test(user.universityId)) {
                if (department !== undefined && department.trim() !== user.department) {
                    return res.status(403).json({
                        success: false,
                        message: "Security Error: Academic department retrieved from simulated university database cannot be modified."
                    });
                }
            }
        }

        if (name && name.trim()) {
            user.name = name.trim();
        }
        if (universityId !== undefined) {
            user.universityId = universityId.trim();
        }
        if (department !== undefined) {
            user.department = department.trim();
        }

        await user.save();

        return res.status(200).json({
            success: true,
            message: "Profile updated successfully.",
            user: user.toJSON()
        });
    } catch (error) {
        console.error("updateProfile error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to update profile.",
            error: error.message
        });
    }
}

/**
 * POST /api/auth/register/student
 * Dedicated student self-registration endpoint
 */
async function signupStudent(req, res) {
    req.body.role = "STUDENT";
    return signup(req, res);
}

/**
 * GET /api/auth/invitation-details
 * Retrieves details for an invitation token so the frontend can display pre-approved details
 */
async function getInvitationDetails(req, res) {
    try {
        const rawToken = req.query.token || req.headers["x-invitation-token"];
        if (!rawToken || typeof rawToken !== "string") {
            return res.status(400).json({
                success: false,
                message: "Invitation token is required."
            });
        }

        const tokenHash = crypto.createHash("sha256").update(rawToken.trim()).digest("hex");
        const invitation = await AccountInvitation.findOne({ tokenHash });

        if (!invitation) {
            return res.status(404).json({
                success: false,
                message: "Invalid invitation token. Please check the link or contact your administrator."
            });
        }

        if (invitation.isUsed) {
            return res.status(400).json({
                success: false,
                message: "This invitation link has already been used to activate an account. Please log in."
            });
        }

        if (invitation.expiresAt < new Date()) {
            return res.status(400).json({
                success: false,
                message: "This invitation link has expired. Please contact an administrator to request a new invitation."
            });
        }

        return res.status(200).json({
            success: true,
            email: invitation.email,
            role: invitation.role,
            requestType: invitation.requestType,
            metadata: invitation.metadata || {},
            expiresAt: invitation.expiresAt
        });
    } catch (error) {
        console.error("getInvitationDetails error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to retrieve invitation details.",
            error: error.message
        });
    }
}

/**
 * POST /api/auth/activate-account
 * Single-use account activation establishing confidential password for approved user
 */
async function activateAccount(req, res) {
    try {
        const { token, password, confirmPassword } = req.body;

        if (!token || typeof token !== "string") {
            return res.status(400).json({
                success: false,
                message: "Invitation token is required."
            });
        }

        if (!password || password.length < 6) {
            return res.status(400).json({
                success: false,
                message: "Password must be at least 6 characters long."
            });
        }

        if (confirmPassword && password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Passwords do not match."
            });
        }

        const tokenHash = crypto.createHash("sha256").update(token.trim()).digest("hex");
        const invitation = await AccountInvitation.findOne({ tokenHash });

        if (!invitation) {
            return res.status(404).json({
                success: false,
                message: "Invalid or nonexistent invitation token."
            });
        }

        if (invitation.isUsed) {
            return res.status(400).json({
                success: false,
                message: "This invitation has already been used. Please log in with your credentials."
            });
        }

        if (invitation.expiresAt < new Date()) {
            return res.status(400).json({
                success: false,
                message: "This invitation token has expired. Please request a new invitation from an administrator."
            });
        }

        // Check if an active account already exists with this email
        const normalizedEmail = invitation.email.toLowerCase().trim();
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser && existingUser.isActive && existingUser.passwordHash) {
            return res.status(409).json({
                success: false,
                message: "An active account with this email address already exists. Please log in instead."
            });
        }

        const salt = await bcrypt.genSalt(10);
        const passwordHash = await bcrypt.hash(password, salt);

        const assignedRole = invitation.role;
        const userType = ROLE_USER_TYPE_MAP[assignedRole] || (assignedRole.includes("EMPLOYER") || assignedRole.includes("INDUSTRY") ? "EXTERNAL" : "INTERNAL");

        const meta = invitation.metadata || {};
        const fullName = meta.fullName || meta.contactPersonName || meta.name || "Authorized Member";
        const companyName = meta.companyName || "Partner Organization";
        const department = meta.department || (userType === "EXTERNAL" ? companyName : "Academic Administration");

        let user;
        if (existingUser) {
            existingUser.passwordHash = passwordHash;
            existingUser.name = fullName;
            existingUser.role = assignedRole;
            existingUser.userType = userType;
            existingUser.department = department;
            existingUser.accountStatus = "ACTIVE";
            existingUser.isActive = true;
            user = await existingUser.save();
        } else {
            user = await User.create({
                name: fullName,
                email: normalizedEmail,
                passwordHash,
                role: assignedRole,
                userType,
                department,
                accountStatus: "ACTIVE",
                isActive: true,
                externalIdentityRef: userType === "EXTERNAL" ? `EXT-${Date.now()}` : undefined,
                universityId: userType === "INTERNAL" ? `UNIV-${Date.now()}` : undefined
            });
        }

        // If employer, create or link Employer profile
        if (assignedRole === "EMPLOYER_ADMIN") {
            try {
                let employerRecord = await Employer.findOne({ contactEmail: normalizedEmail });
                if (!employerRecord) {
                    await Employer.create({
                        organisationName: companyName,
                        description: meta.description || `Verified partner organization: ${companyName}`,
                        website: meta.website || "",
                        contactEmail: normalizedEmail,
                        contactPhone: meta.phone || "",
                        primaryAdminId: user._id,
                        verificationStatus: "VERIFIED",
                        isActive: true,
                        address: {
                            street: "Corporate Office",
                            city: "Corporate City",
                            state: "State",
                            country: "India",
                            raw: "Corporate Office"
                        }
                    });
                } else {
                    employerRecord.primaryAdminId = user._id;
                    employerRecord.verificationStatus = "VERIFIED";
                    await employerRecord.save();
                }
            } catch (empErr) {
                console.error("Error creating/linking Employer record during activation:", empErr.message);
            }
        }

        // Mark invitation as consumed (single-use)
        invitation.isUsed = true;
        invitation.usedAt = new Date();
        invitation.createdUser = user._id;
        await invitation.save();

        // Update the source access request
        if (invitation.requestType === "EMPLOYER") {
            await EmployerAccessRequest.findByIdAndUpdate(invitation.requestId, {
                status: "APPROVED",
                activatedUserId: user._id
            });
        } else if (invitation.requestType === "STAFF") {
            await StaffAccessRequest.findByIdAndUpdate(invitation.requestId, {
                status: "APPROVED",
                activatedUserId: user._id
            });
        }

        const authToken = generateToken(user);

        return res.status(201).json({
            success: true,
            message: "Account activated successfully! You may now access your dashboard.",
            token: authToken,
            user: user.toJSON()
        });
    } catch (error) {
        console.error("activateAccount error:", error);
        return res.status(500).json({
            success: false,
            message: "Failed to activate account.",
            error: error.message
        });
    }
}

module.exports = {
    signup,
    signupStudent,
    login,
    getMe,
    updateProfile,
    lookupDemoStudent,
    requestDemoVerificationCode,
    initiateStudentVerification,
    verifyStudentOtp,
    getVerifiedStudentDetails,
    getInvitationDetails,
    activateAccount
};

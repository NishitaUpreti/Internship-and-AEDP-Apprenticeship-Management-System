"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import AuthShell from "../components/AuthShell";
import { WorkLedgerIcon } from "../components/WorkLedgerLogo";

export default function Signup() {
  const router = useRouter();

  // Mode: "student" | "employer" | "staff"
  const [activeTab, setActiveTab] = useState("student");
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [isLoading, setIsLoading] = useState(false);

  // -------------------------------------------------------------
  // STUDENT FLOW: 1 = Reg No Entry, 2 = Email OTP Verification, 3 = Academic Auto-Fill & Password
  // -------------------------------------------------------------
  const [studentStep, setStudentStep] = useState(1);
  const [regNumber, setRegNumber] = useState("");
  const [otp, setOtp] = useState("");
  const [maskedEmail, setMaskedEmail] = useState("");
  const [cooldown, setCooldown] = useState(0);
  const [isInitiating, setIsInitiating] = useState(false);
  const [isVerifyingOtp, setIsVerifyingOtp] = useState(false);
  const [verificationToken, setVerificationToken] = useState("");
  const [verifiedStudent, setVerifiedStudent] = useState(null);
  const [stepError, setStepError] = useState("");
  const [stepSuccess, setStepSuccess] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const timerRef = useRef(null);

  // Cooldown countdown timer
  useEffect(() => {
    if (cooldown > 0) {
      timerRef.current = setInterval(() => {
        setCooldown((prev) => {
          if (prev <= 1) {
            clearInterval(timerRef.current);
            return 0;
          }
          return prev - 1;
        });
      }, 1000);
    }
    return () => {
      if (timerRef.current) clearInterval(timerRef.current);
    };
  }, [cooldown]);

  const resetStudentFlow = () => {
    setStudentStep(1);
    setOtp("");
    setMaskedEmail("");
    setCooldown(0);
    setVerificationToken("");
    setVerifiedStudent(null);
    setStepError("");
    setStepSuccess("");
    setPassword("");
    setConfirmPassword("");
    if (timerRef.current) clearInterval(timerRef.current);
  };

  // Step 1: Submit Registration Number & Dispatch OTP
  const handleInitiateVerification = async (e) => {
    if (e) e.preventDefault();
    setStepError("");
    setStepSuccess("");
    const trimmed = regNumber.trim();

    if (!trimmed) {
      setStepError("Please enter your university registration number.");
      return;
    }

    if (!/^124\d{5}$/.test(trimmed)) {
      setStepError("Please enter a valid university registration number.");
      return;
    }

    setIsInitiating(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const response = await fetch(`${apiUrl}/api/auth/student/initiate-verification`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ registrationNumber: trimmed }),
      });
      const data = await response.json();

      if (!response.ok) {
        setStepError(data.message || "Failed to initiate student verification. Please check your registration number.");
        return;
      }

      setMaskedEmail(data.maskedEmail || "");
      setCooldown(data.cooldownSeconds || 60);
      setStepSuccess("OTP sent successfully!");
      setStudentStep(2);
    } catch (err) {
      console.error("Verification initiation error:", err);
      setStepError("Network error: Unable to reach the server. Please check your connection.");
    } finally {
      setIsInitiating(false);
    }
  };

  // Step 2: Verify OTP
  const handleVerifyOtp = async (e) => {
    if (e) e.preventDefault();
    setStepError("");
    setStepSuccess("");
    const trimmedReg = regNumber.trim();
    const trimmedOtp = otp.trim();

    if (!trimmedOtp || trimmedOtp.length !== 6) {
      setStepError("Please enter the complete 6-digit verification code.");
      return;
    }

    setIsVerifyingOtp(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const response = await fetch(`${apiUrl}/api/auth/student/verify-otp`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          registrationNumber: trimmedReg,
          otp: trimmedOtp,
        }),
      });
      const data = await response.json();

      if (!response.ok) {
        setStepError(data.message || "Invalid or expired verification code.");
        return;
      }

      setVerificationToken(data.verificationToken);
      setVerifiedStudent(data.student);
      setStepSuccess("Identity verified successfully! Complete your registration below.");
      setStudentStep(3);
    } catch (err) {
      console.error("OTP verification error:", err);
      setStepError("Network error: Failed to verify code. Please try again.");
    } finally {
      setIsVerifyingOtp(false);
    }
  };

  // Resend OTP
  const handleResendOtp = async () => {
    if (cooldown > 0) return;
    await handleInitiateVerification();
  };

  // Student Final Submission
  const handleStudentSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setSuccess("");

    if (!verificationToken || !verifiedStudent) {
      setError("Student verification is required before registration.");
      return;
    }

    if (!password || password.length < 6) {
      setError("Password must be at least 6 characters long.");
      return;
    }

    if (password !== confirmPassword) {
      setError("Passwords do not match.");
      return;
    }

    setIsLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const payload = {
        role: "student",
        registrationNumber: regNumber.trim(),
        verificationToken,
        password,
        confirmPassword,
      };

      const response = await fetch(`${apiUrl}/api/auth/signup`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Failed to create account. Please try again.");
        return;
      }

      setSuccess("Account created successfully! Redirecting to student portal...");

      if (data.token) {
        localStorage.setItem("token", data.token);
        localStorage.setItem("user", JSON.stringify(data.user));
        window.dispatchEvent(new Event("p15_user_changed"));
      }

      setTimeout(() => {
        router.push("/student");
      }, 1200);
    } catch (err) {
      console.error("Signup network error:", err);
      setError("Network error: Could not reach the server. Please ensure the backend is running.");
    } finally {
      setIsLoading(false);
    }
  };

  // -------------------------------------------------------------
  // EMPLOYER ACCESS REQUEST FLOW
  // -------------------------------------------------------------
  const [empForm, setEmpForm] = useState({
    companyName: "",
    contactPersonName: "",
    officialEmail: "",
    phone: "",
    website: "",
    description: "",
    verificationDetails: "",
  });
  const [empSubmitted, setEmpSubmitted] = useState(false);
  const [empError, setEmpError] = useState("");
  const [empLoading, setEmpLoading] = useState(false);

  const handleEmployerRequestSubmit = async (e) => {
    e.preventDefault();
    setEmpError("");

    if (!empForm.companyName.trim()) {
      setEmpError("Company / Organisation name is required.");
      return;
    }
    if (!empForm.contactPersonName.trim()) {
      setEmpError("Contact person name is required.");
      return;
    }
    if (!empForm.officialEmail.trim()) {
      setEmpError("Official company email is required.");
      return;
    }
    if (!empForm.phone.trim()) {
      setEmpError("Contact phone number is required.");
      return;
    }

    setEmpLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const response = await fetch(`${apiUrl}/api/access-requests/employer`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(empForm),
      });

      const data = await response.json();

      if (!response.ok) {
        setEmpError(data.message || "Failed to submit request.");
        return;
      }

      setEmpSubmitted(true);
    } catch (err) {
      console.error("Employer request error:", err);
      setEmpError("Network error: Failed to connect to server.");
    } finally {
      setEmpLoading(false);
    }
  };

  // -------------------------------------------------------------
  // STAFF ACCESS REQUEST FLOW (Faculty & Supervisors)
  // -------------------------------------------------------------
  const [staffForm, setStaffForm] = useState({
    fullName: "",
    institutionalEmail: "",
    requestedRole: "FACULTY_SUPERVISOR",
    department: "",
    employeeId: "",
    reason: "",
  });
  const [staffSubmitted, setStaffSubmitted] = useState(false);
  const [staffError, setStaffError] = useState("");
  const [staffLoading, setStaffLoading] = useState(false);

  const handleStaffRequestSubmit = async (e) => {
    e.preventDefault();
    setStaffError("");

    if (!staffForm.fullName.trim()) {
      setStaffError("Full name is required.");
      return;
    }
    if (!staffForm.institutionalEmail.trim()) {
      setStaffError("Institutional email is required.");
      return;
    }
    if (!staffForm.department.trim()) {
      setStaffError("Department / Division is required.");
      return;
    }

    setStaffLoading(true);
    try {
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const response = await fetch(`${apiUrl}/api/access-requests/staff`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(staffForm),
      });

      const data = await response.json();

      if (!response.ok) {
        setStaffError(data.message || "Failed to submit request.");
        return;
      }

      setStaffSubmitted(true);
    } catch (err) {
      console.error("Staff request error:", err);
      setStaffError("Network error: Failed to connect to server.");
    } finally {
      setStaffLoading(false);
    }
  };

  return (
    <AuthShell
      headerTag="Onboarding"
      headerSub="// CREDENTIAL_STANDARD_W3C"
      sessionTag="SESSION 0X4F9B"
      headline="join."
      bandLabel="VERIFICATION // CREDENTIAL INFRASTRUCTURE"
      hashLabel="HASH: NCRF-REGISTRY-V2"
      footerLeft="TLS 1.3 ENCRYPTED • WORKLEDGER REGISTRY"
    >
      <div className="bg-[var(--wl-auth-card)] backdrop-blur-xl p-6 sm:p-8 rounded-2xl w-full max-w-lg shadow-2xl border border-[var(--wl-border)]">
        {/* Card Header */}
        <div className="mb-6 pb-4 border-b border-[var(--wl-border)]">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]">
            <span className="text-[var(--wl-text-muted)]">Credential Onboarding</span>
            <span className="text-[var(--wl-accent-text)] font-semibold">01 / 02</span>
          </div>
          <Link href="/" className="mt-2 inline-flex items-center gap-2.5 group">
            <WorkLedgerIcon size={28} className="group-hover:scale-105 transition-transform shrink-0" />
            <h2 className="text-[var(--wl-text)] text-xl font-bold tracking-tight">
              Create WorkLedger Account
            </h2>
          </Link>
        </div>

        {/* Access Role Navigation Tabs */}
        <div className="mb-6">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[var(--wl-input-bg)] rounded-xl border border-[var(--wl-border)]">
            <button
              type="button"
              onClick={() => {
                setActiveTab("student");
                setError("");
                setSuccess("");
                resetStudentFlow();
              }}
              className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center cursor-pointer ${
                activeTab === "student"
                  ? "bg-[#FF6B00]/15 border border-[#FF6B00]/60 text-[var(--wl-accent-text)] shadow-sm"
                  : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
              }`}
            >
              Student Signup
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("employer");
                setError("");
                setSuccess("");
              }}
              className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center cursor-pointer ${
                activeTab === "employer"
                  ? "bg-[#FF6B00]/15 border border-[#FF6B00]/60 text-[var(--wl-accent-text)] shadow-sm"
                  : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
              }`}
            >
              Employers
            </button>
            <button
              type="button"
              onClick={() => {
                setActiveTab("staff");
                setError("");
                setSuccess("");
              }}
              className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center cursor-pointer ${
                activeTab === "staff"
                  ? "bg-[#FF6B00]/15 border border-[#FF6B00]/60 text-[var(--wl-accent-text)] shadow-sm"
                  : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
              }`}
            >
              Staff Access
            </button>
          </div>
          <p className="text-[11px] text-[var(--wl-text-muted)] text-center mt-2">
            {activeTab === "student" && "Direct student registration via university-verified OTP."}
            {activeTab === "employer" && "Corporate access requires institutional administrative approval."}
            {activeTab === "staff" && "Faculty and Industry Supervisors require administrative verification."}
          </p>
        </div>

        {/* ------------------------------------------------------------- */}
        {/* TAB 1: STUDENT FLOW */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "student" && (
          <div className="space-y-5">
            {/* Stage Indicator */}
            <div className="flex items-center justify-between text-xs px-2.5 py-2 bg-[var(--wl-input-bg)] rounded-lg border border-[var(--wl-border)]">
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 1 ? "text-[var(--wl-accent-text)]" : "text-[var(--wl-text-subtle)]"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 1 ? "bg-[#FF6B00] text-white" : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)]"}`}>1</span>
                Verification
              </span>
              <span className="text-[var(--wl-text-subtle)]">→</span>
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 2 ? "text-[var(--wl-accent-text)]" : "text-[var(--wl-text-subtle)]"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 2 ? "bg-[#FF6B00] text-white" : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)]"}`}>2</span>
                OTP Code
              </span>
              <span className="text-[var(--wl-text-subtle)]">→</span>
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 3 ? "text-emerald-500" : "text-[var(--wl-text-subtle)]"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 3 ? "bg-emerald-600 text-white" : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)]"}`}>3</span>
                Complete
              </span>
            </div>

            {/* STAGE 1: Registration Number Entry */}
            {studentStep === 1 && (
              <div className="p-5 rounded-xl bg-[var(--wl-input-bg)] border border-[var(--wl-border)] shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--wl-accent-text)] bg-[#FF6B00]/10 border border-[#FF6B00]/30 px-2.5 py-1 rounded">
                    Student Verification
                  </span>
                </div>
                <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed">
                  Enter your university registration number. Your university-registered email will be securely located and an OTP will be dispatched automatically.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1.5">
                    Registration Number
                  </label>
                  <input
                    type="text"
                    placeholder="Enter your registration number"
                    value={regNumber}
                    onChange={(e) => {
                      setRegNumber(e.target.value.trim());
                      setStepError("");
                    }}
                    className="w-full p-3 text-sm rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none transition font-mono tracking-wider placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                {stepError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-500">
                    {stepError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleInitiateVerification}
                  disabled={isInitiating || !regNumber}
                  className="w-full py-3 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF6B00]/20 flex items-center justify-center gap-2"
                >
                  {isInitiating ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      Searching University Database...
                    </>
                  ) : (
                    "Verify Student"
                  )}
                </button>
              </div>
            )}

            {/* STAGE 2: Email OTP Verification */}
            {studentStep === 2 && (
              <div className="p-5 rounded-xl bg-[var(--wl-input-bg)] border border-[var(--wl-border)] shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[var(--wl-accent-text)] bg-[#FF6B00]/10 border border-[#FF6B00]/30 px-2.5 py-1 rounded">
                    Verify Your University Email
                  </span>
                  <button
                    type="button"
                    onClick={resetStudentFlow}
                    className="text-xs text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] underline cursor-pointer"
                  >
                    Change Registration No.
                  </button>
                </div>

                <div className="p-3.5 bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-lg text-xs text-[var(--wl-text-secondary)] space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-500">
                    <span>✓</span>
                    <span>OTP sent successfully</span>
                  </div>
                  <p className="text-[var(--wl-text-secondary)]">
                    We have sent a 6-digit verification code to:
                  </p>
                  <p className="text-[var(--wl-text)] font-mono font-bold text-sm bg-[var(--wl-input-bg)] p-2 rounded border border-[var(--wl-border)]">
                    {maskedEmail || "Your registered university email"}
                  </p>
                  <p className="text-[11px] text-[var(--wl-text-muted)] pt-1">
                    Please check your university-registered inbox to continue. The code expires in 5 minutes.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1.5">
                    Enter 6-Digit Verification Code
                  </label>
                  <input
                    type="text"
                    placeholder="· · · · · ·"
                    value={otp}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, "").slice(0, 6);
                      setOtp(val);
                      setStepError("");
                    }}
                    maxLength={6}
                    autoFocus
                    className="w-full p-3 text-center text-2xl font-mono tracking-[0.5em] rounded-lg bg-[var(--wl-input-bg)] text-[#FF6B00] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none transition"
                  />
                </div>

                {stepError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-500">
                    {stepError}
                  </div>
                )}
                {stepSuccess && (
                  <div className="p-2.5 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-500">
                    {stepSuccess}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={isVerifyingOtp || otp.length !== 6}
                  className="w-full py-3 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF6B00]/20 flex items-center justify-center gap-2"
                >
                  {isVerifyingOtp ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      Verifying Code...
                    </>
                  ) : (
                    "Verify OTP"
                  )}
                </button>

                <div className="text-center pt-1">
                  {cooldown > 0 ? (
                    <span className="text-xs text-[var(--wl-text-muted)]">
                      Resend OTP in <strong className="text-[var(--wl-accent-text)] font-mono">{cooldown}s</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={isInitiating}
                      className="text-xs text-[var(--wl-accent-text)] hover:underline font-semibold cursor-pointer"
                    >
                      {isInitiating ? "Sending new code..." : "Resend OTP"}
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* STAGE 3: Auto-Filled Academic Details & Complete Registration */}
            {studentStep === 3 && verifiedStudent && (
              <form onSubmit={handleStudentSubmit} className="space-y-5">
                <div className="p-4 rounded-xl bg-[var(--wl-input-bg)] border border-emerald-500/50 shadow-md space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-500 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse"></span>
                      University-Verified Student Details
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 bg-emerald-500/10 text-emerald-500 rounded border border-emerald-500/30">
                      {verifiedStudent.registrationNumber}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs bg-[var(--wl-surface)] p-3 rounded-lg border border-[var(--wl-border)]">
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[11px]">Full Name</span>
                      <strong className="text-[var(--wl-text)] text-xs">{verifiedStudent.name}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[11px]">Registered Email</span>
                      <strong className="text-[var(--wl-text-secondary)] text-xs font-mono break-all">{verifiedStudent.email}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[11px]">Branch / Program</span>
                      <strong className="text-[var(--wl-text)] text-xs">{verifiedStudent.branch || verifiedStudent.department}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[11px]">Semester</span>
                      <span className="text-[var(--wl-text-secondary)] text-xs font-medium">Semester {verifiedStudent.semester || "—"}</span>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[11px]">Cumulative CGPA</span>
                      <strong className="text-emerald-500 text-xs">{verifiedStudent.cgpa !== undefined ? verifiedStudent.cgpa : "—"}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[11px]">Academic Status</span>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                        {verifiedStudent.academicStatus || "ACTIVE"}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-[var(--wl-text-muted)] flex items-center gap-1">
                    <span>🔒</span>
                    Academic records verified via institutional registry and locked for compliance.
                  </p>
                </div>

                <div className="space-y-4 pt-1">
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1.5">
                      Create Password
                    </label>
                    <input
                      type="password"
                      placeholder="Minimum 6 characters"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full p-3 text-sm rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      placeholder="Re-enter your password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full p-3 text-sm rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-500">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="p-3 bg-emerald-500/10 border border-emerald-500/30 rounded-lg text-xs text-emerald-500">
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF6B00]/20 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      Creating Account...
                    </>
                  ) : (
                    "Complete Student Registration"
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: EMPLOYER ACCESS REQUEST */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "employer" && (
          <div className="space-y-4">
            {empSubmitted ? (
              <div className="p-6 rounded-xl bg-[var(--wl-input-bg)] border border-emerald-500/40 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/15 text-emerald-500 text-xl flex items-center justify-center mx-auto border border-emerald-500/40">
                  ✓
                </div>
                <h3 className="text-base font-bold text-[var(--wl-text)]">Access Request Submitted</h3>
                <span className="inline-block px-3 py-1 bg-[#FF6B00]/10 border border-[#FF6B00]/40 text-[var(--wl-accent-text)] rounded-full text-xs font-semibold">
                  Status: Awaiting Administrator Review
                </span>
                <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed max-w-sm mx-auto">
                  Thank you, <strong>{empForm.contactPersonName}</strong>. Your organization access request for{" "}
                  <strong>{empForm.companyName}</strong> has been received by our institutional administrative desk.
                </p>
                <p className="text-[11px] text-[var(--wl-text-muted)]">
                  Once your organization is verified, a single-use activation invitation will be sent to{" "}
                  <span className="text-[var(--wl-text)] font-mono">{empForm.officialEmail}</span>.
                </p>
                <div className="pt-2">
                  <Link
                    href="/login"
                    className="inline-block px-4 py-2 bg-[var(--wl-surface-alt)] hover:opacity-90 text-[var(--wl-text)] border border-[var(--wl-border)] text-xs font-semibold rounded-lg transition"
                  >
                    Return to Login
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEmployerRequestSubmit} className="space-y-3.5">
                <div className="p-3 bg-[var(--wl-input-bg)] border border-[#FF6B00]/30 rounded-lg text-xs">
                  <p className="font-semibold text-[var(--wl-accent-text)] mb-0.5">Corporate &amp; Employer Governance</p>
                  <p className="text-[var(--wl-text-secondary)] text-[11px] leading-relaxed">
                    Direct self-creation of active Employer accounts is disabled for platform security. Please submit your organization details for administrative review.
                  </p>
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Company / Organization Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Technologies Pvt Ltd"
                    required
                    value={empForm.companyName}
                    onChange={(e) => setEmpForm({ ...empForm, companyName: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Contact Person Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Sarah Connor"
                      required
                      value={empForm.contactPersonName}
                      onChange={(e) => setEmpForm({ ...empForm, contactPersonName: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Contact Phone *</label>
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      required
                      value={empForm.phone}
                      onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Official Company Email *</label>
                  <input
                    type="email"
                    placeholder="contact@company.com"
                    required
                    value={empForm.officialEmail}
                    onChange={(e) => setEmpForm({ ...empForm, officialEmail: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Website URL (Optional)</label>
                  <input
                    type="url"
                    placeholder="https://company.com"
                    value={empForm.website}
                    onChange={(e) => setEmpForm({ ...empForm, website: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Organization Description / Verification Info</label>
                  <textarea
                    rows={2}
                    placeholder="Industry sector, corporate registration / CIN, or placement overview..."
                    value={empForm.description}
                    onChange={(e) => setEmpForm({ ...empForm, description: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none resize-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                {empError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-500">
                    {empError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={empLoading}
                  className="w-full py-3 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF6B00]/20 flex items-center justify-center gap-2 text-xs"
                >
                  {empLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      Submitting Access Request...
                    </>
                  ) : (
                    "Submit Organization Access Request"
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 3: STAFF ACCESS REQUEST (Faculty & Supervisors) */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "staff" && (
          <div className="space-y-4">
            {staffSubmitted ? (
              <div className="p-6 rounded-xl bg-[var(--wl-input-bg)] border border-[#FF6B00]/40 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-[#FF6B00]/15 text-[#FF6B00] text-xl flex items-center justify-center mx-auto border border-[#FF6B00]/40">
                  ✓
                </div>
                <h3 className="text-base font-bold text-[var(--wl-text)]">Staff Request Submitted</h3>
                <span className="inline-block px-3 py-1 bg-[#FF6B00]/10 border border-[#FF6B00]/40 text-[var(--wl-accent-text)] rounded-full text-xs font-semibold">
                  Status: Awaiting Institutional Authorization
                </span>
                <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed max-w-sm mx-auto">
                  Thank you, <strong>{staffForm.fullName}</strong>. Your request for{" "}
                  <strong>{staffForm.requestedRole === "FACULTY_SUPERVISOR" ? "Faculty Supervisor" : "Industry Supervisor"}</strong>{" "}
                  privileges has been logged with the university administration desk.
                </p>
                <p className="text-[11px] text-[var(--wl-text-muted)]">
                  Upon approval, an account activation invitation will be dispatched to{" "}
                  <span className="text-[var(--wl-text)] font-mono">{staffForm.institutionalEmail}</span>.
                </p>
                <div className="pt-2">
                  <Link
                    href="/login"
                    className="inline-block px-4 py-2 bg-[var(--wl-surface-alt)] hover:opacity-90 text-[var(--wl-text)] border border-[var(--wl-border)] text-xs font-semibold rounded-lg transition"
                  >
                    Return to Login
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleStaffRequestSubmit} className="space-y-3.5">
                <div className="p-3 bg-[var(--wl-input-bg)] border border-[#FF6B00]/30 rounded-lg text-xs">
                  <p className="font-semibold text-[var(--wl-accent-text)] mb-0.5">Institutional Staff Verification</p>
                  <p className="text-[var(--wl-text-secondary)] text-[11px] leading-relaxed">
                    Faculty Supervisors and Industry Supervisors require administrative verification to oversee student agreements, log hour approvals, and submit evaluations.
                  </p>
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Requested Privilege Role *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStaffForm({ ...staffForm, requestedRole: "FACULTY_SUPERVISOR" })}
                      className={`p-2.5 text-xs font-semibold rounded-lg border text-center transition cursor-pointer ${
                        staffForm.requestedRole === "FACULTY_SUPERVISOR"
                          ? "bg-[#FF6B00]/15 border-[#FF6B00]/60 text-[var(--wl-accent-text)] shadow-sm"
                          : "bg-[var(--wl-input-bg)] border-[var(--wl-border)] text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
                      }`}
                    >
                      Faculty Supervisor
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffForm({ ...staffForm, requestedRole: "INDUSTRY_SUPERVISOR" })}
                      className={`p-2.5 text-xs font-semibold rounded-lg border text-center transition cursor-pointer ${
                        staffForm.requestedRole === "INDUSTRY_SUPERVISOR"
                          ? "bg-[#FF6B00]/15 border-[#FF6B00]/60 text-[var(--wl-accent-text)] shadow-sm"
                          : "bg-[var(--wl-input-bg)] border-[var(--wl-border)] text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
                      }`}
                    >
                      Industry Supervisor
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Full Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. Ramesh Gupta"
                    required
                    value={staffForm.fullName}
                    onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Institutional / Work Email *</label>
                  <input
                    type="email"
                    placeholder="r.gupta@university.edu or ramesh@company.com"
                    required
                    value={staffForm.institutionalEmail}
                    onChange={(e) => setStaffForm({ ...staffForm, institutionalEmail: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Department / Organization *</label>
                    <input
                      type="text"
                      placeholder="e.g. Computer Science"
                      required
                      value={staffForm.department}
                      onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Employee / Staff ID (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. FAC-8821"
                      value={staffForm.employeeId}
                      onChange={(e) => setStaffForm({ ...staffForm, employeeId: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Reason / Placement Supervision Context</label>
                  <textarea
                    rows={2}
                    placeholder="Assigned students, academic program oversight, or mentoring role..."
                    value={staffForm.reason}
                    onChange={(e) => setStaffForm({ ...staffForm, reason: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-input-bg)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF6B00] outline-none resize-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                {staffError && (
                  <div className="p-3 bg-red-500/10 border border-red-500/30 rounded-lg text-xs text-red-500">
                    {staffError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={staffLoading}
                  className="w-full py-3 bg-[#FF6B00] hover:bg-[#FF6B00]/90 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF6B00]/20 flex items-center justify-center gap-2 text-xs"
                >
                  {staffLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      Submitting Staff Request...
                    </>
                  ) : (
                    "Submit Staff Access Request"
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Existing account link */}
        <p className="text-[var(--wl-text-muted)] text-xs text-center mt-6">
          Already have an authorized account?{" "}
          <Link href="/login" className="text-[var(--wl-accent-text)] hover:underline font-semibold">
            Sign In
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

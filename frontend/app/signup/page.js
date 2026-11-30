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
  const [showPassword, setShowPassword] = useState(false);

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
  };

  // Step 1: Submit Registration Number & Trigger OTP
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
      setStepError("Registration number must be an 8-digit numeric string starting with 124 (e.g. 12410147).");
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
        name: verifiedStudent.name,
        email: verifiedStudent.email,
        password,
        role: "STUDENT",
        userType: "INTERNAL",
        registrationNumber: verifiedStudent.registrationNumber,
        department: verifiedStudent.branch || verifiedStudent.department,
        verificationToken,
      };

      const response = await fetch(`${apiUrl}/api/auth/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const data = await response.json();

      if (!response.ok) {
        setError(data.message || "Registration failed. Please try again.");
        return;
      }

      setSuccess("Account registered successfully! Redirecting to login...");
      setTimeout(() => {
        router.push("/login");
      }, 1500);
    } catch (err) {
      console.error("Registration error:", err);
      setError("Network error: Failed to complete registration.");
    } finally {
      setIsLoading(false);
    }
  };

  // -------------------------------------------------------------
  // EMPLOYER ACCESS REQUEST STATE
  // -------------------------------------------------------------
  const [empForm, setEmpForm] = useState({
    companyName: "",
    contactPersonName: "",
    officialEmail: "",
    phone: "",
    website: "",
    description: "",
  });
  const [empLoading, setEmpLoading] = useState(false);
  const [empSubmitted, setEmpSubmitted] = useState(false);
  const [empError, setEmpError] = useState("");

  const handleEmployerRequestSubmit = async (e) => {
    e.preventDefault();
    setEmpError("");

    if (!empForm.companyName.trim()) {
      setEmpError("Company name is required.");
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
  // STAFF ACCESS REQUEST STATE (Faculty & Supervisors)
  // -------------------------------------------------------------
  const [staffForm, setStaffForm] = useState({
    fullName: "",
    institutionalEmail: "",
    phone: "",
    department: "",
    designation: "",
    requestedRole: "FACULTY_SUPERVISOR", // "FACULTY_SUPERVISOR" | "INDUSTRY_SUPERVISOR"
    notes: "",
  });
  const [staffLoading, setStaffLoading] = useState(false);
  const [staffSubmitted, setStaffSubmitted] = useState(false);
  const [staffError, setStaffError] = useState("");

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
      <div className="bg-[var(--wl-auth-card)] backdrop-blur-xl p-6 sm:p-8 rounded-2xl w-full max-w-xl shadow-2xl border border-[var(--wl-border)]">
        {/* Card Header */}
        <div className="mb-6 pb-4 border-b border-[var(--wl-border)]">
          <div className="flex items-center justify-between text-[10px] font-mono uppercase tracking-[0.18em]">
            <span className="text-[var(--wl-text-muted)]">Credential Onboarding</span>
            <span className="text-[#FF7900] font-semibold">01 / 02</span>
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
                  ? "bg-[#FF7900]/15 border border-[#FF7900]/60 text-[#FF7900] shadow-sm"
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
                  ? "bg-[#FF7900]/15 border border-[#FF7900]/60 text-[#FF7900] shadow-sm"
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
                  ? "bg-[#FF7900]/15 border border-[#FF7900]/60 text-[#FF7900] shadow-sm"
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
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 1 ? "text-[#FF7900]" : "text-[var(--wl-text-subtle)]"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 1 ? "bg-[#FF7900] text-white" : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)]"}`}>1</span>
                Roll Number
              </span>
              <span className="text-[var(--wl-text-subtle)]">→</span>
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 2 ? "text-[#FF7900]" : "text-[var(--wl-text-subtle)]"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 2 ? "bg-[#FF7900] text-white" : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)]"}`}>2</span>
                Email OTP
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
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF7900] bg-[#FF7900]/10 border border-[#FF7900]/30 px-2.5 py-1 rounded">
                    Student Verification
                  </span>
                </div>
                <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed">
                  Enter your university registration number. Your university-registered email will be securely located and an OTP will be dispatched automatically.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1.5">
                    Registration Number (8-digit)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. 12410147"
                    value={regNumber}
                    onChange={(e) => {
                      setRegNumber(e.target.value.trim());
                      setStepError("");
                    }}
                    className="w-full p-3 text-sm rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none transition font-mono tracking-wider placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                {stepError && (
                  <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-lg text-xs text-red-200">
                    {stepError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleInitiateVerification}
                  disabled={isInitiating || !regNumber}
                  className="w-full py-3 bg-[#FF7900] hover:bg-[#FF8C24] text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF7900]/20 flex items-center justify-center gap-2"
                >
                  {isInitiating ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Searching University Database...</span>
                    </>
                  ) : (
                    <span>Verify Roll Number &rarr;</span>
                  )}
                </button>
              </div>
            )}

            {/* STAGE 2: Email OTP Verification */}
            {studentStep === 2 && (
              <div className="p-5 rounded-xl bg-[var(--wl-input-bg)] border border-[var(--wl-border)] shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF7900] bg-[#FF7900]/10 border border-[#FF7900]/30 px-2.5 py-1 rounded">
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
                  <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1.5 text-center">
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
                    className="w-full p-3 text-center text-2xl font-mono tracking-[0.5em] rounded-lg bg-[var(--wl-surface)] text-[#FF7900] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none transition"
                  />
                </div>

                {stepError && (
                  <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-lg text-xs text-red-200">
                    {stepError}
                  </div>
                )}
                {stepSuccess && (
                  <div className="p-2.5 bg-emerald-950/40 border border-emerald-700/60 rounded-lg text-xs text-emerald-200">
                    {stepSuccess}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={isVerifyingOtp || otp.length !== 6}
                  className="w-full py-3 bg-[#FF7900] hover:bg-[#FF8C24] text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF7900]/20 flex items-center justify-center gap-2"
                >
                  {isVerifyingOtp ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Verifying Code...</span>
                    </>
                  ) : (
                    <span>Confirm &amp; Proceed &rarr;</span>
                  )}
                </button>

                <div className="text-center pt-1">
                  {cooldown > 0 ? (
                    <span className="text-xs text-[var(--wl-text-muted)]">
                      Resend OTP in <strong className="text-[#FF7900] font-mono">{cooldown}s</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={isInitiating}
                      className="text-xs text-[#FF7900] hover:underline font-semibold cursor-pointer"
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
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      University-Verified Student Details
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 bg-emerald-950/40 text-emerald-300 rounded border border-emerald-700/50">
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
                      <strong className="text-emerald-400 text-xs">{verifiedStudent.cgpa !== undefined ? verifiedStudent.cgpa : "—"}</strong>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[11px]">Academic Status</span>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-950/40 text-emerald-300 border border-emerald-700/50">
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
                      type={showPassword ? "text" : "password"}
                      placeholder="Minimum 6 characters"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full p-3 text-sm rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>

                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type={showPassword ? "text" : "password"}
                      placeholder="Re-enter your password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full p-3 text-sm rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>

                  <div className="flex items-center gap-2">
                    <input
                      type="checkbox"
                      id="showPass"
                      checked={showPassword}
                      onChange={(e) => setShowPassword(e.target.checked)}
                      className="rounded accent-[#FF7900]"
                    />
                    <label htmlFor="showPass" className="text-xs text-[var(--wl-text-muted)] cursor-pointer">
                      Show passwords
                    </label>
                  </div>
                </div>

                {error && (
                  <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-lg text-xs text-red-200">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-lg text-xs text-emerald-200">
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3.5 bg-[#FF7900] hover:bg-[#FF8C24] text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-lg shadow-[#FF7900]/20 flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Creating Student Account...</span>
                    </>
                  ) : (
                    <span>Complete Registration &amp; Launch Portal &rarr;</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 2: EMPLOYER REGISTRATION FORM */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "employer" && (
          <div className="space-y-4">
            {empSubmitted ? (
              <div className="p-6 bg-emerald-950/30 border border-emerald-700/50 rounded-xl text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center text-xl">
                  ✓
                </div>
                <h3 className="font-bold text-sm text-emerald-300">Access Request Received</h3>
                <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed max-w-sm mx-auto">
                  Thank you for applying to join the WorkLedger Employer Network. Your application has been logged for administrative verification.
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
                <div className="p-3 bg-[var(--wl-input-bg)] border border-[#FF7900]/30 rounded-lg text-xs">
                  <p className="font-semibold text-[#FF7900] mb-0.5">Accredited Employer Onboarding</p>
                  <p className="text-[var(--wl-text-secondary)] text-[11px] leading-relaxed">
                    Partner with participating universities to post internships, manage selections, issue offers, and verify real work-hours for earned academic credit.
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
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Contact Person Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Priya Sharma"
                    required
                    value={empForm.contactPersonName}
                    onChange={(e) => setEmpForm({ ...empForm, contactPersonName: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Official Company Email *</label>
                  <input
                    type="email"
                    placeholder="hr@acme.com or recruiter@acme.com"
                    required
                    value={empForm.officialEmail}
                    onChange={(e) => setEmpForm({ ...empForm, officialEmail: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Contact Phone *</label>
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      required
                      value={empForm.phone}
                      onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Company Website</label>
                    <input
                      type="url"
                      placeholder="https://acme.com"
                      value={empForm.website}
                      onChange={(e) => setEmpForm({ ...empForm, website: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Brief Description / Internship Opportunities</label>
                  <textarea
                    rows={2}
                    placeholder="Software engineering, data analytics, product management..."
                    value={empForm.description}
                    onChange={(e) => setEmpForm({ ...empForm, description: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none resize-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                {empError && (
                  <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-lg text-xs text-red-200">
                    {empError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={empLoading}
                  className="w-full py-3 bg-[#FF7900] hover:bg-[#FF8C24] text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF7900]/20 flex items-center justify-center gap-2 text-xs"
                >
                  {empLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Submitting Employer Request...</span>
                    </>
                  ) : (
                    <span>Submit Employer Access Request &rarr;</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* ------------------------------------------------------------- */}
        {/* TAB 3: STAFF ACCESS REQUEST FORM */}
        {/* ------------------------------------------------------------- */}
        {activeTab === "staff" && (
          <div className="space-y-4">
            {staffSubmitted ? (
              <div className="p-6 bg-emerald-950/30 border border-emerald-700/50 rounded-xl text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 mx-auto flex items-center justify-center text-xl">
                  ✓
                </div>
                <h3 className="font-bold text-sm text-emerald-300">Staff Access Request Submitted</h3>
                <p className="text-xs text-[var(--wl-text-secondary)] leading-relaxed max-w-sm mx-auto">
                  Your supervisor credentials request has been forwarded to the institutional administrator for department authorization.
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
                <div className="p-3 bg-[var(--wl-input-bg)] border border-[#FF7900]/30 rounded-lg text-xs">
                  <p className="font-semibold text-[#FF7900] mb-0.5">Institutional Staff Verification</p>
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
                          ? "bg-[#FF7900]/15 border-[#FF7900]/60 text-[#FF7900] shadow-sm"
                          : "bg-[var(--wl-surface)] border-[var(--wl-border)] text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
                      }`}
                    >
                      Faculty Supervisor
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffForm({ ...staffForm, requestedRole: "INDUSTRY_SUPERVISOR" })}
                      className={`p-2.5 text-xs font-semibold rounded-lg border text-center transition cursor-pointer ${
                        staffForm.requestedRole === "INDUSTRY_SUPERVISOR"
                          ? "bg-[#FF7900]/15 border-[#FF7900]/60 text-[#FF7900] shadow-sm"
                          : "bg-[var(--wl-surface)] border-[var(--wl-border)] text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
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
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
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
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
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
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                  <div>
                    <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Designation</label>
                    <input
                      type="text"
                      placeholder="e.g. Associate Professor"
                      value={staffForm.designation}
                      onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-[var(--wl-text-secondary)] text-xs font-medium mb-1">Contact Phone</label>
                  <input
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={staffForm.phone}
                    onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[var(--wl-surface)] text-[var(--wl-text)] border border-[var(--wl-border)] focus:border-[#FF7900] outline-none placeholder:text-[var(--wl-text-subtle)]"
                  />
                </div>

                {staffError && (
                  <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-lg text-xs text-red-200">
                    {staffError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={staffLoading}
                  className="w-full py-3 bg-[#FF7900] hover:bg-[#FF8C24] text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md shadow-[#FF7900]/20 flex items-center justify-center gap-2 text-xs"
                >
                  {staffLoading ? (
                    <>
                      <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                      <span>Submitting Staff Request...</span>
                    </>
                  ) : (
                    <span>Submit Staff Access Request &rarr;</span>
                  )}
                </button>
              </form>
            )}
          </div>
        )}

        {/* Existing account link */}
        <p className="text-[var(--wl-text-muted)] text-xs text-center mt-6 pt-4 border-t border-[var(--wl-border)]">
          Already have an authorized account?{" "}
          <Link href="/login" className="text-[#FF7900] hover:underline font-semibold">
            Sign In
          </Link>
        </p>
      </div>
    </AuthShell>
  );
}

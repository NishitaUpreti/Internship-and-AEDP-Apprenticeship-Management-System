"use client";
import { useState, useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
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
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex items-center justify-center p-4 sm:p-6 lg:p-12">
      {/* Container with Split Layout matching Login */}
      <div className="w-full max-w-5xl grid grid-cols-1 lg:grid-cols-12 rounded-3xl overflow-hidden border border-[#303030] bg-[#111111] shadow-2xl">
        
        {/* Left Side: Brand Identity & Registration Flow Guidance */}
        <div className="lg:col-span-5 p-8 sm:p-10 bg-gradient-to-br from-[#121212] via-[#0E0E0E] to-[#0A0A0A] border-b lg:border-b-0 lg:border-r border-[#303030] flex flex-col justify-between relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-[#FF7900] via-[#FF8C24] to-transparent"></div>
          <div className="absolute -top-24 -left-24 w-72 h-72 bg-[#FF7900]/10 rounded-full blur-3xl pointer-events-none"></div>

          <div>
            {/* Logo */}
            <Link href="/" className="inline-flex items-center gap-3 group mb-8">
              <WorkLedgerIcon size={44} className="group-hover:scale-105 transition-transform" />
              <div>
                <span className="text-xl font-extrabold tracking-tight text-white block">
                  Work<span className="text-[#FF7900]">Ledger</span>
                </span>
                <span className="text-[10px] uppercase font-bold tracking-[0.18em] text-[#FF8C24] block mt-0.5">
                  Verified Work. Earned Credit.
                </span>
              </div>
            </Link>

            {/* Badge */}
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF7900]/10 border border-[#FF7900]/30 text-[#FF8C24] text-[11px] font-bold uppercase tracking-wider mb-5">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF7900] animate-pulse"></span>
              Onboarding Gateway
            </div>

            <h1 className="text-2xl sm:text-3xl font-extrabold tracking-tight text-[#F5F5F5] leading-tight mb-4">
              Institutional Student &amp; Partner Registration.
            </h1>

            <p className="text-xs sm:text-sm text-[#A1A1A1] leading-relaxed mb-6">
              Create your verified student profile through institutional email OTP verification, or submit an accredited enterprise access request.
            </p>

            {/* Registration Safeguards */}
            <div className="space-y-3 mb-6">
              <div className="p-3 rounded-xl bg-[#171717] border border-[#262626] text-xs">
                <span className="text-[#FF7900] font-bold block mb-0.5">01 // Academic Identity Protection</span>
                <p className="text-[#A1A1A1] text-[11px]">Direct registration requires matching your university roll number against the institutional roster.</p>
              </div>

              <div className="p-3 rounded-xl bg-[#171717] border border-[#262626] text-xs">
                <span className="text-[#FF7900] font-bold block mb-0.5">02 // Single-Use Email OTP</span>
                <p className="text-[#A1A1A1] text-[11px]">A 6-digit cryptographic verification code is sent directly to your registered university inbox.</p>
              </div>

              <div className="p-3 rounded-xl bg-[#171717] border border-[#262626] text-xs">
                <span className="text-[#FF7900] font-bold block mb-0.5">03 // Immutable Credit Record</span>
                <p className="text-[#A1A1A1] text-[11px]">Academic program, branch, and CGPA are verified and locked to prevent credit fabrication.</p>
              </div>
            </div>
          </div>

          <div className="pt-6 border-t border-[#242424] flex items-center justify-between text-[10px] font-mono text-[#707070]">
            <span>ROSTER VERIFIED</span>
            <span>NEP 2020 COMPLIANT</span>
          </div>
        </div>

        {/* Right Side: Tabbed Registration Form */}
        <div className="lg:col-span-7 p-8 sm:p-10 bg-[#171717] flex flex-col justify-between">
          <div>
            {/* Header */}
            <div className="mb-6">
              <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF7900] block mb-1">
                Account Creation
              </span>
              <h2 className="text-xl sm:text-2xl font-bold tracking-tight text-[#F5F5F5]">
                {activeTab === "student"
                  ? "Student Self-Registration"
                  : activeTab === "employer"
                  ? "Request Organization Access"
                  : "Institutional Staff Verification"}
              </h2>
            </div>

            {/* Access Role Tabs */}
            <div className="mb-6">
              <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#111111] rounded-xl border border-[#303030]">
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("student");
                    setError("");
                    setSuccess("");
                    resetStudentFlow();
                  }}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center ${
                    activeTab === "student"
                      ? "bg-[#FF7900] text-white shadow-md shadow-[#FF7900]/20"
                      : "text-[#A1A1A1] hover:text-[#F5F5F5] hover:bg-[#1a1a1a]"
                  }`}
                >
                  Student
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("employer");
                    setError("");
                    setSuccess("");
                  }}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center ${
                    activeTab === "employer"
                      ? "bg-[#FF7900] text-white shadow-md shadow-[#FF7900]/20"
                      : "text-[#A1A1A1] hover:text-[#F5F5F5] hover:bg-[#1a1a1a]"
                  }`}
                >
                  Employer
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setActiveTab("staff");
                    setError("");
                    setSuccess("");
                  }}
                  className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center ${
                    activeTab === "staff"
                      ? "bg-[#FF7900] text-white shadow-md shadow-[#FF7900]/20"
                      : "text-[#A1A1A1] hover:text-[#F5F5F5] hover:bg-[#1a1a1a]"
                  }`}
                >
                  Staff Access
                </button>
              </div>
              <p className="text-[11px] text-[#A1A1A1] text-center mt-2.5">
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
                <div className="flex items-center justify-between text-xs px-3 py-2 bg-[#111111] rounded-xl border border-[#303030]">
                  <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 1 ? "text-[#FF7900]" : "text-[#707070]"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${studentStep >= 1 ? "bg-[#FF7900] text-white" : "bg-[#262626] text-[#707070]"}`}>1</span>
                    Roll Number
                  </span>
                  <span className="text-[#404040]">→</span>
                  <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 2 ? "text-[#FF7900]" : "text-[#707070]"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${studentStep >= 2 ? "bg-[#FF7900] text-white" : "bg-[#262626] text-[#707070]"}`}>2</span>
                    Email OTP
                  </span>
                  <span className="text-[#404040]">→</span>
                  <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 3 ? "text-[#34D399]" : "text-[#707070]"}`}>
                    <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] font-bold ${studentStep >= 3 ? "bg-[#34D399] text-white" : "bg-[#262626] text-[#707070]"}`}>3</span>
                    Complete
                  </span>
                </div>

                {/* STAGE 1: Registration Number Entry */}
                {studentStep === 1 && (
                  <div className="p-5 rounded-2xl bg-[#141414] border border-[#303030] shadow-sm space-y-4">
                    <div className="flex items-center gap-2">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF7900] bg-[#FF7900]/15 px-2.5 py-1 rounded-md border border-[#FF7900]/30">
                        Step 1 // Roll Number Lookup
                      </span>
                    </div>
                    <p className="text-xs text-[#A1A1A1] leading-relaxed">
                      Enter your 8-digit university roll number. We will look up your record in the institutional database and dispatch an OTP to your registered email.
                    </p>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-2">
                        University Registration Number
                      </label>
                      <input
                        type="text"
                        placeholder="e.g. 12410147"
                        value={regNumber}
                        onChange={(e) => {
                          setRegNumber(e.target.value.trim());
                          setStepError("");
                        }}
                        className="w-full p-3 text-sm rounded-xl bg-[#111111] text-[#F5F5F5] border border-[#303030] focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] outline-none transition font-mono tracking-wider placeholder-[#707070]"
                      />
                    </div>

                    {stepError && (
                      <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-xl text-xs text-red-200 flex items-center gap-2">
                        <svg className="w-4 h-4 shrink-0 text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                        </svg>
                        <span>{stepError}</span>
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleInitiateVerification}
                      disabled={isInitiating || !regNumber}
                      className="w-full py-3.5 bg-[#FF7900] hover:bg-[#FF8C24] text-white text-sm font-semibold rounded-xl transition disabled:opacity-50 cursor-pointer shadow-lg shadow-[#FF7900]/20 flex items-center justify-center gap-2"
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
                  <div className="p-5 rounded-2xl bg-[#141414] border border-[#303030] shadow-sm space-y-4">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-bold uppercase tracking-wider text-[#FF7900] bg-[#FF7900]/15 px-2.5 py-1 rounded-md border border-[#FF7900]/30">
                        Step 2 // Enter Verification Code
                      </span>
                      <button
                        type="button"
                        onClick={resetStudentFlow}
                        className="text-xs text-[#A1A1A1] hover:text-[#F5F5F5] underline"
                      >
                        Change Roll No.
                      </button>
                    </div>

                    <div className="p-3.5 bg-[#171717] border border-[#303030] rounded-xl text-xs space-y-2">
                      <div className="flex items-center gap-1.5 font-semibold text-[#34D399]">
                        <span>✓</span>
                        <span>OTP dispatched to registered email</span>
                      </div>
                      <p className="text-[#A1A1A1]">
                        We have dispatched a 6-digit code to:
                      </p>
                      <p className="text-white font-mono font-bold text-sm bg-[#111111] p-2.5 rounded-lg border border-[#303030]">
                        {maskedEmail || "Your registered university email"}
                      </p>
                      <p className="text-[11px] text-[#707070]">
                        Check your institutional inbox. Code expires in 5 minutes.
                      </p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-2 text-center">
                        6-Digit Verification Code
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
                        className="w-full p-3.5 text-center text-3xl font-mono tracking-[0.5em] rounded-xl bg-[#111111] text-[#FF7900] border border-[#303030] focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] outline-none transition"
                      />
                    </div>

                    {stepError && (
                      <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-xl text-xs text-red-200">
                        {stepError}
                      </div>
                    )}
                    {stepSuccess && (
                      <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-xl text-xs text-emerald-200">
                        {stepSuccess}
                      </div>
                    )}

                    <button
                      type="button"
                      onClick={handleVerifyOtp}
                      disabled={isVerifyingOtp || otp.length !== 6}
                      className="w-full py-3.5 bg-[#FF7900] hover:bg-[#FF8C24] text-white text-sm font-semibold rounded-xl transition disabled:opacity-50 cursor-pointer shadow-lg shadow-[#FF7900]/20 flex items-center justify-center gap-2"
                    >
                      {isVerifyingOtp ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                          <span>Verifying Code...</span>
                        </>
                      ) : (
                        <span>Verify OTP &amp; Proceed &rarr;</span>
                      )}
                    </button>

                    <div className="text-center pt-1">
                      {cooldown > 0 ? (
                        <span className="text-xs text-[#A1A1A1]">
                          Resend available in <strong className="text-[#FF7900] font-mono">{cooldown}s</strong>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={handleResendOtp}
                          disabled={isInitiating}
                          className="text-xs text-[#FF7900] hover:text-[#FF8C24] font-semibold underline cursor-pointer"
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
                    <div className="p-4 rounded-2xl bg-[#141414] border border-[#303030] shadow-md space-y-3">
                      <div className="flex items-center justify-between">
                        <span className="text-xs font-bold uppercase tracking-wider text-[#34D399] flex items-center gap-1.5">
                          <span className="w-2 h-2 rounded-full bg-[#34D399] animate-pulse"></span>
                          Institutional Roster Verified
                        </span>
                        <span className="text-[11px] font-mono px-2 py-0.5 bg-[#202020] text-[#FF8C24] rounded-md border border-[#383838]">
                          {verifiedStudent.registrationNumber}
                        </span>
                      </div>

                      <div className="grid grid-cols-2 gap-2.5 text-xs bg-[#111111] p-3 rounded-xl border border-[#262626]">
                        <div>
                          <span className="text-[#707070] block text-[11px]">Full Name</span>
                          <strong className="text-white text-xs">{verifiedStudent.name}</strong>
                        </div>
                        <div>
                          <span className="text-[#707070] block text-[11px]">Verified Email</span>
                          <strong className="text-[#F5F5F5] text-xs font-mono break-all">{verifiedStudent.email}</strong>
                        </div>
                        <div>
                          <span className="text-[#707070] block text-[11px]">Branch / Program</span>
                          <strong className="text-white text-xs">{verifiedStudent.branch || verifiedStudent.department}</strong>
                        </div>
                        <div>
                          <span className="text-[#707070] block text-[11px]">Semester</span>
                          <span className="text-[#F5F5F5] text-xs font-medium">Semester {verifiedStudent.semester || "—"}</span>
                        </div>
                        <div>
                          <span className="text-[#707070] block text-[11px]">Cumulative CGPA</span>
                          <strong className="text-[#34D399] text-xs">{verifiedStudent.cgpa !== undefined ? verifiedStudent.cgpa : "—"}</strong>
                        </div>
                        <div>
                          <span className="text-[#707070] block text-[11px]">Academic Status</span>
                          <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-[#34D399]/15 text-[#34D399] border border-[#34D399]/30">
                            {verifiedStudent.academicStatus || "ACTIVE"}
                          </span>
                        </div>
                      </div>

                      <p className="text-[11px] text-[#707070] flex items-center gap-1">
                        <span>🔒</span>
                        Academic data verified via university database and locked to prevent tampering.
                      </p>
                    </div>

                    <div className="space-y-4 pt-1">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-2">
                          Create Account Password
                        </label>
                        <div className="relative">
                          <input
                            type={showPassword ? "text" : "password"}
                            placeholder="Minimum 6 characters"
                            required
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            className="w-full pl-3.5 pr-12 py-3 text-sm rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] outline-none"
                          />
                          <button
                            type="button"
                            onClick={() => setShowPassword(!showPassword)}
                            className="absolute inset-y-0 right-0 pr-3.5 flex items-center text-[#707070] hover:text-[#F5F5F5] transition"
                          >
                            {showPassword ? "Hide" : "Show"}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-2">
                          Confirm Password
                        </label>
                        <input
                          type={showPassword ? "text" : "password"}
                          placeholder="Re-enter your password"
                          required
                          value={confirmPassword}
                          onChange={(e) => setConfirmPassword(e.target.value)}
                          className="w-full p-3 text-sm rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] outline-none"
                        />
                      </div>
                    </div>

                    {error && (
                      <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-xl text-xs text-red-200">
                        {error}
                      </div>
                    )}
                    {success && (
                      <div className="p-3 bg-emerald-950/40 border border-emerald-700/60 rounded-xl text-xs text-emerald-200">
                        {success}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={isLoading}
                      className="w-full py-3.5 bg-[#FF7900] hover:bg-[#FF8C24] text-white font-semibold rounded-xl transition disabled:opacity-50 cursor-pointer shadow-lg shadow-[#FF7900]/20 flex items-center justify-center gap-2"
                    >
                      {isLoading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                          <span>Creating Student Account...</span>
                        </>
                      ) : (
                        <span>Complete Student Registration &rarr;</span>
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
                  <div className="p-6 rounded-2xl bg-[#141414] border border-[#34D399]/40 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-[#34D399]/15 text-[#34D399] text-xl flex items-center justify-center mx-auto border border-[#34D399]/40">
                      ✓
                    </div>
                    <h3 className="text-base font-bold text-white">Access Request Submitted</h3>
                    <span className="inline-block px-3 py-1 bg-amber-950/40 border border-amber-600/50 text-amber-300 rounded-full text-xs font-semibold">
                      Status: Awaiting Administrator Review
                    </span>
                    <p className="text-xs text-[#A1A1A1] leading-relaxed max-w-sm mx-auto">
                      Thank you, <strong>{empForm.contactPersonName}</strong>. Your organization access request for{" "}
                      <strong>{empForm.companyName}</strong> has been logged for administrative verification.
                    </p>
                    <p className="text-[11px] text-[#707070]">
                      Upon approval, an activation invitation will be dispatched to{" "}
                      <span className="text-white font-mono">{empForm.officialEmail}</span>.
                    </p>
                    <div className="pt-2">
                      <Link
                        href="/login"
                        className="inline-block px-4 py-2 bg-[#202020] hover:bg-[#282828] border border-[#383838] text-white text-xs font-semibold rounded-xl transition"
                      >
                        Return to Login
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleEmployerRequestSubmit} className="space-y-3.5">
                    <div className="p-3 bg-[#141414] border border-[#303030] rounded-xl text-xs text-[#A1A1A1]">
                      <p className="font-semibold text-[#FF7900] mb-0.5">Corporate &amp; Employer Governance</p>
                      <p className="text-[11px] leading-relaxed text-[#707070]">
                        Direct self-creation of active Employer accounts is disabled for academic safety. Please submit your company details for administrator onboarding.
                      </p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Company / Organization Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Acme Technologies Pvt Ltd"
                        required
                        value={empForm.companyName}
                        onChange={(e) => setEmpForm({ ...empForm, companyName: e.target.value })}
                        className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Contact Person *</label>
                        <input
                          type="text"
                          placeholder="e.g. Sarah Connor"
                          required
                          value={empForm.contactPersonName}
                          onChange={(e) => setEmpForm({ ...empForm, contactPersonName: e.target.value })}
                          className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Contact Phone *</label>
                        <input
                          type="tel"
                          placeholder="+91 98765 43210"
                          required
                          value={empForm.phone}
                          onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                          className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Official Corporate Email *</label>
                      <input
                        type="email"
                        placeholder="contact@company.com"
                        required
                        value={empForm.officialEmail}
                        onChange={(e) => setEmpForm({ ...empForm, officialEmail: e.target.value })}
                        className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Website URL (Optional)</label>
                      <input
                        type="url"
                        placeholder="https://company.com"
                        value={empForm.website}
                        onChange={(e) => setEmpForm({ ...empForm, website: e.target.value })}
                        className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Organization Overview</label>
                      <textarea
                        rows={2}
                        placeholder="Industry sector, corporate registration / CIN, or placement overview..."
                        value={empForm.description}
                        onChange={(e) => setEmpForm({ ...empForm, description: e.target.value })}
                        className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none resize-none"
                      />
                    </div>

                    {empError && (
                      <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-xl text-xs text-red-200">
                        {empError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={empLoading}
                      className="w-full py-3 bg-[#FF7900] hover:bg-[#FF8C24] text-white font-semibold rounded-xl transition disabled:opacity-50 cursor-pointer shadow-lg shadow-[#FF7900]/20 flex items-center justify-center gap-2 text-xs"
                    >
                      {empLoading ? (
                        <>
                          <span className="w-4 h-4 border-2 border-white/30 border-t-white rounded-full animate-spin"></span>
                          <span>Submitting Access Request...</span>
                        </>
                      ) : (
                        <span>Submit Organization Access Request &rarr;</span>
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
                  <div className="p-6 rounded-2xl bg-[#141414] border border-[#34D399]/40 text-center space-y-3">
                    <div className="w-12 h-12 rounded-full bg-[#34D399]/15 text-[#34D399] text-xl flex items-center justify-center mx-auto border border-[#34D399]/40">
                      ✓
                    </div>
                    <h3 className="text-base font-bold text-white">Staff Request Submitted</h3>
                    <span className="inline-block px-3 py-1 bg-amber-950/40 border border-amber-600/50 text-amber-300 rounded-full text-xs font-semibold">
                      Status: Awaiting Institutional Authorization
                    </span>
                    <p className="text-xs text-[#A1A1A1] leading-relaxed max-w-sm mx-auto">
                      Thank you, <strong>{staffForm.fullName}</strong>. Your request for{" "}
                      <strong>{staffForm.requestedRole === "FACULTY_SUPERVISOR" ? "Faculty Supervisor" : "Industry Supervisor"}</strong>{" "}
                      privileges has been logged with the university administration desk.
                    </p>
                    <p className="text-[11px] text-[#707070]">
                      Upon approval, an account activation invitation will be dispatched to{" "}
                      <span className="text-white font-mono">{staffForm.institutionalEmail}</span>.
                    </p>
                    <div className="pt-2">
                      <Link
                        href="/login"
                        className="inline-block px-4 py-2 bg-[#202020] hover:bg-[#282828] border border-[#383838] text-white text-xs font-semibold rounded-xl transition"
                      >
                        Return to Login
                      </Link>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleStaffRequestSubmit} className="space-y-3.5">
                    <div className="p-3 bg-[#141414] border border-[#303030] rounded-xl text-xs text-[#A1A1A1]">
                      <p className="font-semibold text-[#FF7900] mb-0.5">Institutional Staff Verification</p>
                      <p className="text-[11px] leading-relaxed text-[#707070]">
                        Faculty Supervisors and Industry Supervisors require administrative verification to oversee student agreements, log hour approvals, and submit evaluations.
                      </p>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Requested Privilege Role *</label>
                      <div className="grid grid-cols-2 gap-2">
                        <button
                          type="button"
                          onClick={() => setStaffForm({ ...staffForm, requestedRole: "FACULTY_SUPERVISOR" })}
                          className={`p-2.5 text-xs font-semibold rounded-xl border text-center transition ${
                            staffForm.requestedRole === "FACULTY_SUPERVISOR"
                              ? "bg-[#FF7900] text-white border-[#FF7900] shadow-sm"
                              : "bg-[#111111] border-[#303030] text-[#A1A1A1] hover:border-[#404040]"
                          }`}
                        >
                          Faculty Supervisor
                        </button>
                        <button
                          type="button"
                          onClick={() => setStaffForm({ ...staffForm, requestedRole: "INDUSTRY_SUPERVISOR" })}
                          className={`p-2.5 text-xs font-semibold rounded-xl border text-center transition ${
                            staffForm.requestedRole === "INDUSTRY_SUPERVISOR"
                              ? "bg-[#FF7900] text-white border-[#FF7900] shadow-sm"
                              : "bg-[#111111] border-[#303030] text-[#A1A1A1] hover:border-[#404040]"
                          }`}
                        >
                          Industry Supervisor
                        </button>
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Full Name *</label>
                      <input
                        type="text"
                        placeholder="e.g. Dr. Ramesh Gupta"
                        required
                        value={staffForm.fullName}
                        onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                        className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Institutional / Work Email *</label>
                      <input
                        type="email"
                        placeholder="r.gupta@university.edu or ramesh@company.com"
                        required
                        value={staffForm.institutionalEmail}
                        onChange={(e) => setStaffForm({ ...staffForm, institutionalEmail: e.target.value })}
                        className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                      />
                    </div>

                    <div className="grid grid-cols-2 gap-2">
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Department / Organization *</label>
                        <input
                          type="text"
                          placeholder="e.g. Computer Science"
                          required
                          value={staffForm.department}
                          onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                          className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                        />
                      </div>
                      <div>
                        <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Designation</label>
                        <input
                          type="text"
                          placeholder="e.g. Associate Professor"
                          value={staffForm.designation}
                          onChange={(e) => setStaffForm({ ...staffForm, designation: e.target.value })}
                          className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                        />
                      </div>
                    </div>

                    <div>
                      <label className="block text-[11px] font-bold uppercase tracking-wider text-[#A1A1A1] mb-1">Contact Phone</label>
                      <input
                        type="tel"
                        placeholder="+91 98765 43210"
                        value={staffForm.phone}
                        onChange={(e) => setStaffForm({ ...staffForm, phone: e.target.value })}
                        className="w-full p-2.5 text-xs rounded-xl bg-[#111111] text-white border border-[#303030] focus:border-[#FF7900] outline-none"
                      />
                    </div>

                    {staffError && (
                      <div className="p-3 bg-red-950/40 border border-red-700/60 rounded-xl text-xs text-red-200">
                        {staffError}
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={staffLoading}
                      className="w-full py-3 bg-[#FF7900] hover:bg-[#FF8C24] text-white font-semibold rounded-xl transition disabled:opacity-50 cursor-pointer shadow-lg shadow-[#FF7900]/20 flex items-center justify-center gap-2 text-xs"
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
          </div>

          {/* Bottom Card Footer */}
          <div className="mt-8 pt-6 border-t border-[#242424] text-center">
            <p className="text-[#A1A1A1] text-xs">
              Already have an institutional account?{" "}
              <Link
                href="/login"
                className="text-[#FF7900] hover:text-[#FF8C24] font-semibold transition"
              >
                Sign in to your portal
              </Link>
            </p>
          </div>
        </div>

      </div>
    </div>
  );
}

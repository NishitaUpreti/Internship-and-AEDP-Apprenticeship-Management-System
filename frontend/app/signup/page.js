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
    <div className="bg-[#101D2C] min-h-screen flex items-center justify-center p-4">
      <div className="bg-[#18232F] p-8 rounded-2xl w-full max-w-lg my-8 shadow-2xl border border-[#293746]">
        {/* Platform Branding */}
        <div className="flex flex-col items-center mb-6">
          <Link href="/" className="flex flex-col items-center gap-2 mb-2 group">
            <WorkLedgerIcon size={52} className="group-hover:scale-105 transition-transform" />
            <div className="text-center mt-1">
              <span className="text-white text-2xl font-extrabold tracking-tight">
                Work<span className="text-[#55D6D0]">Ledger</span>
              </span>
              <span className="text-[#16A99C] text-[10px] uppercase font-bold tracking-[0.16em] block mt-0.5">
                Verified Work. Earned Credit.
              </span>
            </div>
          </Link>
          <p className="text-[#A8BBCB] text-xs text-center mt-0.5">
            INTERNSHIP &amp; ACADEMIC CREDIT MANAGEMENT
          </p>
          <h1 className="text-white text-xl font-bold text-center mt-3">
            {activeTab === "student"
              ? "Student Registration"
              : activeTab === "employer"
              ? "Request Organization Access"
              : "Institutional Staff Access"}
          </h1>
        </div>

        {/* Access Role Navigation Tabs */}
        <div className="mb-6">
          <div className="grid grid-cols-3 gap-1.5 p-1 bg-[#121820] rounded-xl border border-gray-800">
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
                  ? "bg-blue-600/30 border border-blue-500 text-blue-300 shadow-sm"
                  : "text-gray-400 hover:text-gray-200"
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
              className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center ${
                activeTab === "employer"
                  ? "bg-emerald-600/30 border border-emerald-500 text-emerald-300 shadow-sm"
                  : "text-gray-400 hover:text-gray-200"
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
              className={`py-2 px-2 text-xs font-semibold rounded-lg transition text-center ${
                activeTab === "staff"
                  ? "bg-purple-600/30 border border-purple-500 text-purple-300 shadow-sm"
                  : "text-gray-400 hover:text-gray-200"
              }`}
            >
              Staff Access
            </button>
          </div>
          <p className="text-[11px] text-gray-400 text-center mt-2">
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
            <div className="flex items-center justify-between text-xs px-2 py-1.5 bg-[#121820] rounded-lg border border-gray-800">
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 1 ? "text-blue-400" : "text-gray-500"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 1 ? "bg-blue-600 text-white" : "bg-gray-700 text-gray-400"}`}>1</span>
                Verification
              </span>
              <span className="text-gray-600">→</span>
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 2 ? "text-blue-400" : "text-gray-500"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 2 ? "bg-blue-600 text-white" : "bg-gray-700 text-gray-400"}`}>2</span>
                OTP Code
              </span>
              <span className="text-gray-600">→</span>
              <span className={`font-semibold flex items-center gap-1.5 ${studentStep >= 3 ? "text-emerald-400" : "text-gray-500"}`}>
                <span className={`w-5 h-5 rounded-full flex items-center justify-center text-[10px] ${studentStep >= 3 ? "bg-emerald-600 text-white" : "bg-gray-700 text-gray-400"}`}>3</span>
                Complete
              </span>
            </div>

            {/* STAGE 1: Registration Number Entry */}
            {studentStep === 1 && (
              <div className="p-5 rounded-xl bg-[#141d27] border border-blue-500/40 shadow-sm space-y-4">
                <div className="flex items-center gap-2">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400 bg-blue-900/40 px-2.5 py-1 rounded">
                    Student Verification
                  </span>
                </div>
                <p className="text-xs text-gray-300 leading-relaxed">
                  Enter your university registration number. Your university-registered email will be securely located and an OTP will be dispatched automatically.
                </p>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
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
                    className="w-full p-3 text-sm rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-blue-500 outline-none transition font-mono tracking-wider"
                  />
                </div>

                {stepError && (
                  <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
                    {stepError}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleInitiateVerification}
                  disabled={isInitiating || !regNumber}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md flex items-center justify-center gap-2"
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
              <div className="p-5 rounded-xl bg-[#141d27] border border-blue-500/40 shadow-sm space-y-4">
                <div className="flex items-center justify-between">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-blue-400 bg-blue-900/40 px-2.5 py-1 rounded">
                    Verify Your University Email
                  </span>
                  <button
                    type="button"
                    onClick={resetStudentFlow}
                    className="text-xs text-gray-400 hover:text-gray-200 underline"
                  >
                    Change Registration No.
                  </button>
                </div>

                <div className="p-3.5 bg-blue-950/50 border border-blue-800/80 rounded-lg text-xs text-blue-200 space-y-1">
                  <div className="flex items-center gap-1.5 font-semibold text-emerald-400">
                    <span>✓</span>
                    <span>OTP sent successfully</span>
                  </div>
                  <p className="text-gray-300">
                    We have sent a 6-digit verification code to:
                  </p>
                  <p className="text-white font-mono font-bold text-sm bg-black/30 p-2 rounded border border-blue-900/50">
                    {maskedEmail || "Your registered university email"}
                  </p>
                  <p className="text-[11px] text-gray-400 pt-1">
                    Please check your university-registered inbox to continue. The code expires in 5 minutes.
                  </p>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-gray-300 mb-1.5">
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
                    className="w-full p-3 text-center text-2xl font-mono tracking-[0.5em] rounded-lg bg-[#10161d] text-emerald-400 border border-gray-700 focus:border-emerald-500 outline-none transition"
                  />
                </div>

                {stepError && (
                  <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
                    {stepError}
                  </div>
                )}
                {stepSuccess && (
                  <div className="p-2.5 bg-emerald-950/60 border border-emerald-800 rounded-lg text-xs text-emerald-300">
                    {stepSuccess}
                  </div>
                )}

                <button
                  type="button"
                  onClick={handleVerifyOtp}
                  disabled={isVerifyingOtp || otp.length !== 6}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white text-sm font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md flex items-center justify-center gap-2"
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
                    <span className="text-xs text-gray-400">
                      Resend OTP in <strong className="text-blue-400 font-mono">{cooldown}s</strong>
                    </span>
                  ) : (
                    <button
                      type="button"
                      onClick={handleResendOtp}
                      disabled={isInitiating}
                      className="text-xs text-blue-400 hover:text-blue-300 font-semibold underline cursor-pointer"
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
                <div className="p-4 rounded-xl bg-[#141f1a] border border-emerald-500/50 shadow-md space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-bold uppercase tracking-wider text-emerald-400 flex items-center gap-1.5">
                      <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
                      University-Verified Student Details
                    </span>
                    <span className="text-[11px] font-mono px-2 py-0.5 bg-emerald-900/40 text-emerald-300 rounded border border-emerald-700/50">
                      {verifiedStudent.registrationNumber}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2.5 text-xs bg-[#0f1714] p-3 rounded-lg border border-emerald-900/30">
                    <div>
                      <span className="text-gray-400 block text-[11px]">Full Name</span>
                      <strong className="text-white text-xs">{verifiedStudent.name}</strong>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[11px]">Registered Email</span>
                      <strong className="text-gray-200 text-xs font-mono break-all">{verifiedStudent.email}</strong>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[11px]">Branch / Program</span>
                      <strong className="text-white text-xs">{verifiedStudent.branch || verifiedStudent.department}</strong>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[11px]">Semester</span>
                      <span className="text-gray-200 text-xs font-medium">Semester {verifiedStudent.semester || "—"}</span>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[11px]">Cumulative CGPA</span>
                      <strong className="text-emerald-400 text-xs">{verifiedStudent.cgpa !== undefined ? verifiedStudent.cgpa : "—"}</strong>
                    </div>
                    <div>
                      <span className="text-gray-400 block text-[11px]">Academic Status</span>
                      <span className="inline-block px-1.5 py-0.5 rounded text-[10px] font-bold bg-emerald-900/60 text-emerald-300 border border-emerald-600/50">
                        {verifiedStudent.academicStatus || "ACTIVE"}
                      </span>
                    </div>
                  </div>

                  <p className="text-[11px] text-gray-400 flex items-center gap-1">
                    <span>🔒</span>
                    Academic records verified via institutional registry and locked for compliance.
                  </p>
                </div>

                <div className="space-y-4 pt-1">
                  <div>
                    <label className="block text-gray-300 text-xs font-medium mb-1.5">
                      Create Password
                    </label>
                    <input
                      type="password"
                      placeholder="Minimum 6 characters"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      className="w-full p-3 text-sm rounded-lg bg-[#2a2a2a] text-white border border-gray-700 focus:border-orange-500 outline-none"
                    />
                  </div>

                  <div>
                    <label className="block text-gray-300 text-xs font-medium mb-1.5">
                      Confirm Password
                    </label>
                    <input
                      type="password"
                      placeholder="Re-enter your password"
                      required
                      value={confirmPassword}
                      onChange={(e) => setConfirmPassword(e.target.value)}
                      className="w-full p-3 text-sm rounded-lg bg-[#2a2a2a] text-white border border-gray-700 focus:border-orange-500 outline-none"
                    />
                  </div>
                </div>

                {error && (
                  <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
                    {error}
                  </div>
                )}
                {success && (
                  <div className="p-3 bg-emerald-950/60 border border-emerald-800 rounded-lg text-xs text-emerald-300">
                    {success}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={isLoading}
                  className="w-full py-3 bg-orange-600 hover:bg-orange-700 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md flex items-center justify-center gap-2"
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
              <div className="p-6 rounded-xl bg-emerald-950/40 border border-emerald-600/50 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-emerald-900/60 text-emerald-300 text-xl flex items-center justify-center mx-auto border border-emerald-500/50">
                  ✓
                </div>
                <h3 className="text-base font-bold text-white">Access Request Submitted</h3>
                <span className="inline-block px-3 py-1 bg-amber-900/50 border border-amber-600 text-amber-300 rounded-full text-xs font-semibold">
                  Status: Awaiting Administrator Review
                </span>
                <p className="text-xs text-gray-300 leading-relaxed max-w-sm mx-auto">
                  Thank you, <strong>{empForm.contactPersonName}</strong>. Your organization access request for{" "}
                  <strong>{empForm.companyName}</strong> has been received by our institutional administrative desk.
                </p>
                <p className="text-[11px] text-gray-400">
                  Once your organization is verified, a single-use activation invitation will be sent to{" "}
                  <span className="text-white font-mono">{empForm.officialEmail}</span>.
                </p>
                <div className="pt-2">
                  <Link
                    href="/login"
                    className="inline-block px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-xs font-semibold rounded-lg transition"
                  >
                    Return to Login
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleEmployerRequestSubmit} className="space-y-3.5">
                <div className="p-3 bg-emerald-950/40 border border-emerald-800/60 rounded-lg text-xs text-emerald-200">
                  <p className="font-semibold text-emerald-300 mb-0.5">Corporate &amp; Employer Governance</p>
                  <p className="text-gray-300 text-[11px] leading-relaxed">
                    Direct self-creation of active Employer accounts is disabled for platform security. Please submit your organization details for administrative review.
                  </p>
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Company / Organization Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Acme Technologies Pvt Ltd"
                    required
                    value={empForm.companyName}
                    onChange={(e) => setEmpForm({ ...empForm, companyName: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-emerald-500 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-gray-300 text-xs font-medium mb-1">Contact Person Name *</label>
                    <input
                      type="text"
                      placeholder="e.g. Sarah Connor"
                      required
                      value={empForm.contactPersonName}
                      onChange={(e) => setEmpForm({ ...empForm, contactPersonName: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-emerald-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 text-xs font-medium mb-1">Contact Phone *</label>
                    <input
                      type="tel"
                      placeholder="+91 98765 43210"
                      required
                      value={empForm.phone}
                      onChange={(e) => setEmpForm({ ...empForm, phone: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-emerald-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Official Company Email *</label>
                  <input
                    type="email"
                    placeholder="contact@company.com"
                    required
                    value={empForm.officialEmail}
                    onChange={(e) => setEmpForm({ ...empForm, officialEmail: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Website URL (Optional)</label>
                  <input
                    type="url"
                    placeholder="https://company.com"
                    value={empForm.website}
                    onChange={(e) => setEmpForm({ ...empForm, website: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-emerald-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Organization Description / Verification Info</label>
                  <textarea
                    rows={2}
                    placeholder="Industry sector, corporate registration / CIN, or placement overview..."
                    value={empForm.description}
                    onChange={(e) => setEmpForm({ ...empForm, description: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-emerald-500 outline-none resize-none"
                  />
                </div>

                {empError && (
                  <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
                    {empError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={empLoading}
                  className="w-full py-3 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md flex items-center justify-center gap-2 text-xs"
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
              <div className="p-6 rounded-xl bg-purple-950/40 border border-purple-600/50 text-center space-y-3">
                <div className="w-12 h-12 rounded-full bg-purple-900/60 text-purple-300 text-xl flex items-center justify-center mx-auto border border-purple-500/50">
                  ✓
                </div>
                <h3 className="text-base font-bold text-white">Staff Request Submitted</h3>
                <span className="inline-block px-3 py-1 bg-amber-900/50 border border-amber-600 text-amber-300 rounded-full text-xs font-semibold">
                  Status: Awaiting Institutional Authorization
                </span>
                <p className="text-xs text-gray-300 leading-relaxed max-w-sm mx-auto">
                  Thank you, <strong>{staffForm.fullName}</strong>. Your request for{" "}
                  <strong>{staffForm.requestedRole === "FACULTY_SUPERVISOR" ? "Faculty Supervisor" : "Industry Supervisor"}</strong>{" "}
                  privileges has been logged with the university administration desk.
                </p>
                <p className="text-[11px] text-gray-400">
                  Upon approval, an account activation invitation will be dispatched to{" "}
                  <span className="text-white font-mono">{staffForm.institutionalEmail}</span>.
                </p>
                <div className="pt-2">
                  <Link
                    href="/login"
                    className="inline-block px-4 py-2 bg-gray-800 hover:bg-gray-700 text-white text-xs font-semibold rounded-lg transition"
                  >
                    Return to Login
                  </Link>
                </div>
              </div>
            ) : (
              <form onSubmit={handleStaffRequestSubmit} className="space-y-3.5">
                <div className="p-3 bg-purple-950/40 border border-purple-800/60 rounded-lg text-xs text-purple-200">
                  <p className="font-semibold text-purple-300 mb-0.5">Institutional Staff Verification</p>
                  <p className="text-gray-300 text-[11px] leading-relaxed">
                    Faculty Supervisors and Industry Supervisors require administrative verification to oversee student agreements, log hour approvals, and submit evaluations.
                  </p>
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Requested Privilege Role *</label>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setStaffForm({ ...staffForm, requestedRole: "FACULTY_SUPERVISOR" })}
                      className={`p-2.5 text-xs font-semibold rounded-lg border text-center transition ${
                        staffForm.requestedRole === "FACULTY_SUPERVISOR"
                          ? "bg-purple-600/30 border-purple-500 text-purple-200 shadow-sm"
                          : "bg-[#10161d] border-gray-700 text-gray-400 hover:border-gray-600"
                      }`}
                    >
                      Faculty Supervisor
                    </button>
                    <button
                      type="button"
                      onClick={() => setStaffForm({ ...staffForm, requestedRole: "INDUSTRY_SUPERVISOR" })}
                      className={`p-2.5 text-xs font-semibold rounded-lg border text-center transition ${
                        staffForm.requestedRole === "INDUSTRY_SUPERVISOR"
                          ? "bg-purple-600/30 border-purple-500 text-purple-200 shadow-sm"
                          : "bg-[#10161d] border-gray-700 text-gray-400 hover:border-gray-600"
                      }`}
                    >
                      Industry Supervisor
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Full Name *</label>
                  <input
                    type="text"
                    placeholder="e.g. Dr. Ramesh Gupta"
                    required
                    value={staffForm.fullName}
                    onChange={(e) => setStaffForm({ ...staffForm, fullName: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-purple-500 outline-none"
                  />
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Institutional / Work Email *</label>
                  <input
                    type="email"
                    placeholder="r.gupta@university.edu or ramesh@company.com"
                    required
                    value={staffForm.institutionalEmail}
                    onChange={(e) => setStaffForm({ ...staffForm, institutionalEmail: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-purple-500 outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <div>
                    <label className="block text-gray-300 text-xs font-medium mb-1">Department / Organization *</label>
                    <input
                      type="text"
                      placeholder="e.g. Computer Science"
                      required
                      value={staffForm.department}
                      onChange={(e) => setStaffForm({ ...staffForm, department: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-purple-500 outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-gray-300 text-xs font-medium mb-1">Employee / Staff ID (Optional)</label>
                    <input
                      type="text"
                      placeholder="e.g. FAC-8821"
                      value={staffForm.employeeId}
                      onChange={(e) => setStaffForm({ ...staffForm, employeeId: e.target.value })}
                      className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-purple-500 outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-gray-300 text-xs font-medium mb-1">Reason / Placement Supervision Context</label>
                  <textarea
                    rows={2}
                    placeholder="Assigned students, academic program oversight, or mentoring role..."
                    value={staffForm.reason}
                    onChange={(e) => setStaffForm({ ...staffForm, reason: e.target.value })}
                    className="w-full p-2.5 text-xs rounded-lg bg-[#10161d] text-white border border-gray-700 focus:border-purple-500 outline-none resize-none"
                  />
                </div>

                {staffError && (
                  <div className="p-3 bg-red-950/60 border border-red-800 rounded-lg text-xs text-red-300">
                    {staffError}
                  </div>
                )}

                <button
                  type="submit"
                  disabled={staffLoading}
                  className="w-full py-3 bg-purple-600 hover:bg-purple-700 text-white font-semibold rounded-lg transition disabled:opacity-50 cursor-pointer shadow-md flex items-center justify-center gap-2 text-xs"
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
        <p className="text-gray-400 text-xs text-center mt-6">
          Already have an authorized account?{" "}
          <Link href="/login" className="text-orange-500 hover:text-orange-400 font-semibold">
            Sign In
          </Link>
        </p>
      </div>
    </div>
  );
}

"use client";

import React, { useState, useEffect } from "react";

const ALLOWED_TYPES = [
  "application/pdf",
  "application/msword",
  "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
];
const MAX_SIZE = 5 * 1024 * 1024; // 5 MB

export default function OpportunityDetailsModal({
  opportunity,
  onClose,
  onApplySubmit,
  hasApplied = false,
  isStudent = true,
  isSubmitting = false
}) {
  const [coverNote, setCoverNote] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [resumeFile, setResumeFile] = useState(null);
  const [fileError, setFileError] = useState("");

  // Accessibility: close on Escape key
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === "Escape") {
        onClose();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [onClose]);

  if (!opportunity) return null;

  const employerName =
    opportunity.employerId?.companyName ||
    opportunity.employerId?.name ||
    "Partner Employer";

  const stipendDisplay =
    opportunity.stipend?.amount > 0
      ? `₹${Number(opportunity.stipend.amount).toLocaleString("en-IN")}/${
          opportunity.stipend.frequency === "LUMPSUM"
            ? "total"
            : opportunity.stipend.frequency?.toLowerCase() || "month"
        }`
      : "Unpaid / Academic Credit";

  const isExpired =
    opportunity.applicationDeadline &&
    new Date(opportunity.applicationDeadline) < new Date();

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");
    setFileError("");

    // Frontend file validation (if a file was selected)
    if (resumeFile) {
      if (!ALLOWED_TYPES.includes(resumeFile.type)) {
        setFileError("Invalid file type. Only PDF, DOC, and DOCX files are allowed.");
        return;
      }
      if (resumeFile.size > MAX_SIZE) {
        setFileError("File too large. Maximum allowed size is 5 MB.");
        return;
      }
    }

    try {
      await onApplySubmit(opportunity._id, { coverNote, resumeFile });
    } catch (err) {
      setErrorMessage(err.data?.message || err.message || "Failed to submit application");
    }
  };

  const handleFileChange = (e) => {
    setFileError("");
    const file = e.target.files?.[0] || null;
    if (file) {
      if (!ALLOWED_TYPES.includes(file.type)) {
        setFileError("Invalid file type. Only PDF, DOC, and DOCX files are allowed.");
        setResumeFile(null);
        return;
      }
      if (file.size > MAX_SIZE) {
        setFileError("File too large. Maximum allowed size is 5 MB.");
        setResumeFile(null);
        return;
      }
    }
    setResumeFile(file);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="opportunity-details-title"
        className="bg-[#171717] border border-[#303030] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 text-[#F5F5F5] my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#303030] pb-5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                  opportunity.type === "APPRENTICESHIP"
                    ? "bg-purple-950/60 text-purple-300 border-purple-800/60"
                    : opportunity.type === "COOP"
                    ? "bg-blue-950/60 text-blue-300 border-blue-800/60"
                    : "bg-[#FF7900]/15 text-[#FF8C24] border border-[#FF7900]/30 font-semibold"
                }`}
              >
                {opportunity.type === "APPRENTICESHIP"
                  ? "AEDP Apprenticeship"
                  : opportunity.type || "Internship"}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-[#111111] text-[#A1A1A1] border border-[#303030]">
                {opportunity.locationType === "ON_SITE"
                  ? "On-Site"
                  : opportunity.locationType === "REMOTE"
                  ? "Remote"
                  : "Hybrid"}
              </span>
            </div>
            <h2 id="opportunity-details-title" className="text-xl sm:text-2xl font-bold text-[#F5F5F5] mb-1">
              {opportunity.title}
            </h2>
            <p className="text-sm text-[#A1A1A1] flex items-center gap-1.5 font-medium">
              <span>{employerName}</span>
              {opportunity.employerId?.verificationStatus === "VERIFIED" && (
                <span className="text-emerald-400 text-xs flex items-center gap-1">
                  • Verified Employer
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close opportunity details"
            className="p-2 text-[#A1A1A1] hover:text-[#F5F5F5] rounded-lg hover:bg-[#202020] transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Highlight Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 my-4 bg-[#111111] border border-[#303030] rounded-xl px-4 text-xs">
          <div>
            <span className="text-[#707070] block">Stipend</span>
            <span className="text-[#FF7900] font-bold text-sm">{stipendDisplay}</span>
          </div>
          <div>
            <span className="text-[#707070] block">Slots Available</span>
            <span className="text-[#F5F5F5] font-semibold text-sm">
              {opportunity.openings || opportunity.slots || 1}
            </span>
          </div>
          <div>
            <span className="text-[#707070] block">Duration</span>
            <span className="text-[#F5F5F5] font-semibold text-sm">
              {opportunity.durationWeeks ? `${opportunity.durationWeeks} weeks` : "Flexible"}
            </span>
          </div>
          <div>
            <span className="text-[#707070] block">Deadline</span>
            <span className={`font-semibold text-sm ${isExpired ? "text-rose-400" : "text-[#F5F5F5]"}`}>
              {opportunity.applicationDeadline
                ? new Date(opportunity.applicationDeadline).toLocaleDateString()
                : "Open"}
            </span>
          </div>
        </div>

        {/* Detailed Description */}
        <div className="space-y-5 text-sm">
          <div>
            <h4 className="text-xs uppercase font-bold text-[#A1A1A1] tracking-wider mb-2">
              Role Description
            </h4>
            <div className="text-[#D4D4D4] leading-relaxed whitespace-pre-line bg-[#111111] p-4 rounded-xl border border-[#303030]">
              {opportunity.description}
            </div>
          </div>

          {/* Requirements & Qualifications */}
          <div>
            <h4 className="text-xs uppercase font-bold text-[#A1A1A1] tracking-wider mb-2">
              Requirements & Eligibility
            </h4>
            <div className="bg-[#111111] p-4 rounded-xl border border-[#303030] space-y-2">
              {(opportunity.eligibility?.minCgpa > 0 || opportunity.requirements?.minCgpa > 0) && (
                <p className="text-[#D4D4D4]">
                  <strong className="text-[#A1A1A1]">Minimum CGPA:</strong>{" "}
                  <span className="text-[#FF7900] font-semibold">
                    {opportunity.eligibility?.minCgpa ?? opportunity.requirements?.minCgpa}
                  </span>
                </p>
              )}
              {((opportunity.eligibility?.departments && opportunity.eligibility.departments.length > 0) ||
                (opportunity.requirements?.departments && opportunity.requirements.departments.length > 0)) && (
                <p className="text-[#D4D4D4]">
                  <strong className="text-[#A1A1A1]">Target Majors:</strong>{" "}
                  {(opportunity.eligibility?.departments || opportunity.requirements?.departments).join(", ")}
                </p>
              )}
              {((opportunity.skills && opportunity.skills.length > 0) ||
                (opportunity.requirements?.skills && opportunity.requirements.skills.length > 0)) && (
                <div>
                  <strong className="text-[#A1A1A1] block mb-1.5">Required Skills:</strong>
                  <div className="flex flex-wrap gap-1.5">
                    {(opportunity.skills || opportunity.requirements?.skills).map((skill, i) => (
                      <span
                        key={i}
                        className="text-xs px-2.5 py-1 bg-[#202020] border border-[#303030] text-[#FF8C24] rounded-lg"
                      >
                        {skill}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Location Details */}
          {opportunity.location && (
            <div>
              <h4 className="text-xs uppercase font-bold text-[#A1A1A1] tracking-wider mb-1.5">
                Location Details
              </h4>
              <p className="text-[#A1A1A1] text-xs">
                {[
                  opportunity.location.city,
                  opportunity.location.state,
                  opportunity.location.country
                ]
                  .filter(Boolean)
                  .join(", ") || "Remote / Unspecified"}
              </p>
            </div>
          )}

          {/* Application Form Section (Students Only) */}
          {isStudent && (
            <div className="pt-4 border-t border-[#303030]">
              {hasApplied ? (
                <div className="bg-emerald-950/40 border border-emerald-800/60 rounded-xl p-4 text-emerald-300 text-sm flex items-center gap-3">
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>You have already submitted an application for this opportunity.</span>
                </div>
              ) : isExpired ? (
                <div className="bg-rose-950/40 border border-rose-800/60 rounded-xl p-4 text-rose-300 text-sm">
                  Applications for this opportunity are now closed.
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase font-bold text-[#A1A1A1] tracking-wider mb-1.5">
                      Cover Note / Personal Statement (Optional)
                    </label>
                    <textarea
                      rows={4}
                      value={coverNote}
                      onChange={(e) => setCoverNote(e.target.value)}
                      placeholder="Highlight relevant coursework, past projects, or reason for applying..."
                      className="w-full px-4 py-2.5 bg-[#111111] border border-[#303030] rounded-xl text-sm text-[#F5F5F5] placeholder-[#707070] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]"
                    />
                  </div>

                  {/* Resume Upload */}
                  <div>
                    <label className="block text-xs uppercase font-bold text-[#A1A1A1] tracking-wider mb-1.5">
                      Resume / CV (PDF, DOC, DOCX — Max 5 MB)
                    </label>
                    <div className="bg-[#111111] border border-[#303030] rounded-xl p-3 space-y-2">
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={handleFileChange}
                        className="block w-full text-xs text-[#A1A1A1] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-[#FF7900]/15 file:text-[#FF8C24] hover:file:bg-[#FF7900]/25 cursor-pointer"
                      />
                      {resumeFile && (
                        <div className="flex items-center justify-between gap-2 text-xs text-[#F5F5F5] bg-[#202020] px-3 py-2 rounded-lg border border-[#303030]">
                          <span className="truncate">
                            📄 {resumeFile.name}{" "}
                            <span className="text-[#707070]">
                              ({(resumeFile.size / 1024).toFixed(1)} KB)
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setResumeFile(null)}
                            className="shrink-0 text-rose-400 hover:text-rose-300 font-semibold"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                      {fileError && (
                        <p className="text-xs text-rose-400">{fileError}</p>
                      )}
                    </div>
                  </div>

                  {errorMessage && (
                    <div className="p-3 bg-rose-950/50 border border-rose-800 rounded-xl text-rose-300 text-xs">
                      {errorMessage}
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 text-xs font-semibold text-[#A1A1A1] hover:text-[#F5F5F5] bg-[#111111] hover:bg-[#202020] border border-[#303030] rounded-xl transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2.5 text-xs font-semibold text-white bg-[#FF7900] hover:bg-[#FF8C24] disabled:opacity-50 rounded-xl shadow-lg transition-colors flex items-center gap-2"
                    >
                      {isSubmitting ? (
                        <>
                          <div className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin" />
                          Submitting...
                        </>
                      ) : (
                        "Confirm Application"
                      )}
                    </button>
                  </div>
                </form>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

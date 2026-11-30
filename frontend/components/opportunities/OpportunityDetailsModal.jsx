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
        className="bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 text-[var(--wl-text)] my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[var(--wl-border)] pb-5">
          <div>
            <div className="flex items-center gap-2 mb-2">
              <span
                className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
                  opportunity.type === "APPRENTICESHIP"
                    ? "bg-purple-500/15 text-purple-500 border-purple-500/30"
                    : opportunity.type === "COOP"
                    ? "bg-blue-500/15 text-blue-500 border-blue-500/30"
                    : "bg-orange-950/60 text-orange-300 border-orange-800/60"
                }`}
              >
                {opportunity.type === "APPRENTICESHIP"
                  ? "AEDP Apprenticeship"
                  : opportunity.type || "Internship"}
              </span>
              <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border border-[var(--wl-border)]">
                {opportunity.locationType === "ON_SITE"
                  ? "On-Site"
                  : opportunity.locationType === "REMOTE"
                  ? "Remote"
                  : "Hybrid"}
              </span>
            </div>
            <h2 id="opportunity-details-title" className="text-xl sm:text-2xl font-bold text-[var(--wl-text)] mb-1">
              {opportunity.title}
            </h2>
            <p className="text-sm text-[var(--wl-text-muted)] flex items-center gap-1.5 font-medium">
              <span>{employerName}</span>
              {opportunity.employerId?.verificationStatus === "VERIFIED" && (
                <span className="text-emerald-500 text-xs flex items-center gap-1">
                  • Verified Employer
                </span>
              )}
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close opportunity details"
            className="p-2 text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] rounded-lg hover:bg-[var(--wl-surface-alt)] transition-colors"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Highlight Grid */}
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 py-4 my-4 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl px-4 text-xs">
          <div>
            <span className="text-[var(--wl-text-subtle)] block">Stipend</span>
            <span className="text-emerald-500 font-bold text-sm">{stipendDisplay}</span>
          </div>
          <div>
            <span className="text-[var(--wl-text-subtle)] block">Slots Available</span>
            <span className="text-[var(--wl-text)] font-semibold text-sm">
              {opportunity.openings || opportunity.slots || 1}
            </span>
          </div>
          <div>
            <span className="text-[var(--wl-text-subtle)] block">Duration</span>
            <span className="text-[var(--wl-text)] font-semibold text-sm">
              {opportunity.durationWeeks ? `${opportunity.durationWeeks} weeks` : "Flexible"}
            </span>
          </div>
          <div>
            <span className="text-[var(--wl-text-subtle)] block">Deadline</span>
            <span className={`font-semibold text-sm ${isExpired ? "text-rose-500" : "text-[var(--wl-text)]"}`}>
              {opportunity.applicationDeadline
                ? new Date(opportunity.applicationDeadline).toLocaleDateString()
                : "Open"}
            </span>
          </div>
        </div>

        {/* Detailed Description */}
        <div className="space-y-5 text-sm">
          <div>
            <h4 className="text-xs uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-2">
              Role Description
            </h4>
            <div className="text-[var(--wl-text-secondary)] leading-relaxed whitespace-pre-line bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
              {opportunity.description}
            </div>
          </div>

          {/* Requirements & Qualifications */}
          <div>
            <h4 className="text-xs uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-2">
              Requirements & Eligibility
            </h4>
            <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)] space-y-2">
              {(opportunity.eligibility?.minCgpa > 0 || opportunity.requirements?.minCgpa > 0) && (
                <p className="text-[var(--wl-text-secondary)]">
                  <strong className="text-[var(--wl-text-muted)]">Minimum CGPA:</strong>{" "}
                  <span className="text-amber-500 font-semibold">
                    {opportunity.eligibility?.minCgpa ?? opportunity.requirements?.minCgpa}
                  </span>
                </p>
              )}
              {((opportunity.eligibility?.departments && opportunity.eligibility.departments.length > 0) ||
                (opportunity.requirements?.departments && opportunity.requirements.departments.length > 0)) && (
                <p className="text-[var(--wl-text-secondary)]">
                  <strong className="text-[var(--wl-text-muted)]">Target Majors:</strong>{" "}
                  {(opportunity.eligibility?.departments || opportunity.requirements?.departments).join(", ")}
                </p>
              )}
              {((opportunity.skills && opportunity.skills.length > 0) ||
                (opportunity.requirements?.skills && opportunity.requirements.skills.length > 0)) && (
                <div>
                  <strong className="text-[var(--wl-text-muted)] block mb-1.5">Required Skills:</strong>
                  <div className="flex flex-wrap gap-1.5">
                    {(opportunity.skills || opportunity.requirements?.skills).map((skill, i) => (
                      <span
                        key={i}
                        className="text-xs px-2.5 py-1 bg-[var(--wl-surface)] border border-[var(--wl-border)] text-orange-300 rounded-lg"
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
              <h4 className="text-xs uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Location Details
              </h4>
              <p className="text-[var(--wl-text-secondary)] text-xs">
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
            <div className="pt-4 border-t border-[var(--wl-border)]">
              {hasApplied ? (
                <div className="bg-emerald-500/15 border border-emerald-500/30 rounded-xl p-4 text-emerald-500 text-sm flex items-center gap-3">
                  <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                  </svg>
                  <span>You have already submitted an application for this opportunity.</span>
                </div>
              ) : isExpired ? (
                <div className="bg-rose-500/15 border border-rose-500/30 rounded-xl p-4 text-rose-500 text-sm">
                  Applications for this opportunity are now closed.
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-4">
                  <div>
                    <label className="block text-xs uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                      Cover Note / Personal Statement (Optional)
                    </label>
                    <textarea
                      rows={4}
                      value={coverNote}
                      onChange={(e) => setCoverNote(e.target.value)}
                      placeholder="Highlight relevant coursework, past projects, or reason for applying..."
                      className="w-full px-4 py-2.5 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500 focus:ring-1 focus:ring-orange-500"
                    />
                  </div>

                  {/* Resume Upload */}
                  <div>
                    <label className="block text-xs uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                      Resume / CV (PDF, DOC, DOCX — Max 5 MB)
                    </label>
                    <div className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-3 space-y-2">
                      <input
                        type="file"
                        accept=".pdf,.doc,.docx"
                        onChange={handleFileChange}
                        className="block w-full text-xs text-[var(--wl-text-muted)] file:mr-3 file:py-1.5 file:px-3 file:rounded-lg file:border-0 file:text-xs file:font-semibold file:bg-orange-950/60 file:text-orange-300 hover:file:bg-orange-900/60 cursor-pointer"
                      />
                      {resumeFile && (
                        <div className="flex items-center justify-between gap-2 text-xs text-[var(--wl-text-secondary)] bg-[var(--wl-surface)] px-3 py-2 rounded-lg border border-[var(--wl-border)]">
                          <span className="truncate">
                            📄 {resumeFile.name}{" "}
                            <span className="text-[var(--wl-text-subtle)]">
                              ({(resumeFile.size / 1024).toFixed(1)} KB)
                            </span>
                          </span>
                          <button
                            type="button"
                            onClick={() => setResumeFile(null)}
                            className="shrink-0 text-rose-500 hover:text-rose-500 font-semibold"
                          >
                            Remove
                          </button>
                        </div>
                      )}
                      {fileError && (
                        <p className="text-xs text-rose-500">{fileError}</p>
                      )}
                    </div>
                  </div>

                  {errorMessage && (
                    <div className="p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-500 text-xs">
                      {errorMessage}
                    </div>
                  )}

                  <div className="flex justify-end gap-3 pt-2">
                    <button
                      type="button"
                      onClick={onClose}
                      className="px-4 py-2.5 text-xs font-semibold text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] rounded-xl transition-colors"
                    >
                      Cancel
                    </button>
                    <button
                      type="submit"
                      disabled={isSubmitting}
                      className="px-6 py-2.5 text-xs font-semibold text-white bg-orange-600 hover:bg-orange-500 disabled:opacity-50 rounded-xl shadow-lg transition-colors flex items-center gap-2"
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

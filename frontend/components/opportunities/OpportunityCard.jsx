"use client";

import React from "react";

export default function OpportunityCard({
  opportunity,
  onViewDetails,
  onApply,
  hasApplied = false,
  isStudent = true
}) {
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

  const formattedDeadline = opportunity.applicationDeadline
    ? new Date(opportunity.applicationDeadline).toLocaleDateString("en-IN", {
        day: "numeric",
        month: "short",
        year: "numeric"
      })
    : "Open until filled";

  return (
    <div className="bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-[#FF7900]/50 hover:bg-[var(--wl-surface-alt)] rounded-2xl p-6 transition-all duration-200 shadow-lg hover:shadow-[#FF7900]/10 flex flex-col justify-between group cursor-default">
      <div>
        {/* Header tags: Type + Work Mode */}
        <div className="flex items-center justify-between gap-2 mb-3">
          <span
            className={`text-xs px-2.5 py-0.5 rounded-full font-semibold border ${
              opportunity.type === "APPRENTICESHIP"
                ? "bg-purple-500/15 text-purple-500 border-purple-500/30"
                : opportunity.type === "COOP"
                ? "bg-blue-500/15 text-blue-500 border-blue-500/30"
                : "bg-[#FF7900]/15 text-[var(--wl-accent-text)] border-[#FF7900]/40 font-bold"
            }`}
          >
            {opportunity.type === "APPRENTICESHIP"
              ? "AEDP Apprenticeship"
              : opportunity.type || "Internship"}
          </span>

          <span className="text-xs px-2.5 py-0.5 rounded-full font-medium bg-[var(--wl-recessed)] text-[var(--wl-text-muted)] border border-[var(--wl-border)]">
            {opportunity.locationType === "ON_SITE"
              ? "On-Site"
              : opportunity.locationType === "REMOTE"
              ? "Remote"
              : "Hybrid"}
          </span>
        </div>

        {/* Title */}
        <h3 className="text-lg font-bold text-[var(--wl-text)] group-hover:text-[#FF7900] transition-colors line-clamp-1 mb-1">
          {opportunity.title}
        </h3>

        {/* Employer */}
        <p className="text-sm font-medium text-[var(--wl-text-secondary)] mb-4 flex items-center gap-1.5">
          <span>{employerName}</span>
          {opportunity.employerId?.verificationStatus === "VERIFIED" && (
            <svg
              className="w-4 h-4 text-emerald-500 shrink-0"
              fill="currentColor"
              viewBox="0 0 20 20"
              title="Verified Employer"
            >
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
          )}
        </p>

        {/* Description snippet */}
        <p className="text-xs text-[var(--wl-text-muted)] line-clamp-2 mb-4 leading-relaxed">
          {opportunity.description}
        </p>

        {/* Key Attributes Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs py-3 border-y border-[var(--wl-border)] mb-4">
          <div>
            <span className="text-[var(--wl-text-muted)] block text-[11px] uppercase font-semibold tracking-wider">Stipend</span>
            <span className="text-[var(--wl-accent-text)] font-bold">{stipendDisplay}</span>
          </div>
          <div>
            <span className="text-[var(--wl-text-muted)] block text-[11px] uppercase font-semibold tracking-wider">Location</span>
            <span className="text-[var(--wl-text)] font-medium truncate block">
              {opportunity.location?.city || "Flexible / Remote"}
            </span>
          </div>
          <div>
            <span className="text-[var(--wl-text-muted)] block text-[11px] uppercase font-semibold tracking-wider">Duration</span>
            <span className="text-[var(--wl-text)] font-medium">
              {opportunity.durationWeeks ? `${opportunity.durationWeeks} weeks` : "Flexible"}
            </span>
          </div>
          <div>
            <span className="text-[var(--wl-text-muted)] block text-[11px] uppercase font-semibold tracking-wider">Deadline</span>
            <span className={`${isExpired ? "text-rose-500 font-semibold" : "text-[var(--wl-text)] font-medium"}`}>
              {formattedDeadline}
            </span>
          </div>
        </div>

        {/* Tags / Required Skills */}
        {opportunity.requirements?.skills && opportunity.requirements.skills.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-5">
            {opportunity.requirements.skills.slice(0, 3).map((skill, idx) => (
              <span
                key={idx}
                className="text-[11px] px-2.5 py-0.5 bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text-secondary)] font-medium rounded-md"
              >
                {skill}
              </span>
            ))}
            {opportunity.requirements.skills.length > 3 && (
              <span className="text-[11px] px-1.5 py-0.5 text-[var(--wl-text-muted)]">
                +{opportunity.requirements.skills.length - 3} more
              </span>
            )}
          </div>
        )}
      </div>

      {/* Action Footer */}
      <div className="flex items-center gap-2 pt-2">
        <button
          type="button"
          onClick={() => onViewDetails(opportunity)}
          className="flex-1 py-2 px-3 text-xs font-bold text-[var(--wl-text)] hover:text-[#FF7900] bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] hover:border-[#FF7900]/50 rounded-xl transition-all text-center cursor-pointer"
        >
          View Details
        </button>

        {isStudent && (
          hasApplied ? (
            <span className="py-2 px-3.5 text-xs font-bold text-emerald-500 bg-emerald-500/15 border border-emerald-500/30 rounded-xl text-center flex items-center justify-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Applied
            </span>
          ) : isExpired ? (
            <span className="py-2 px-3 text-xs font-semibold text-[var(--wl-text-muted)] bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-center">
              Closed
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onApply(opportunity)}
              className="py-2 px-5 text-xs font-bold text-white bg-[#FF7900] hover:bg-[#FF7900]/90 rounded-xl shadow-md hover:shadow-[#FF7900]/25 transition-all text-center cursor-pointer flex items-center justify-center gap-1"
            >
              Apply Now
            </button>
          )
        )}
      </div>
    </div>
  );
}

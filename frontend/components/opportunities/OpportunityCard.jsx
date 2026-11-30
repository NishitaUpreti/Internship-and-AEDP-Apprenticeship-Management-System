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
    <div className="bg-[#171717] border border-[#303030] hover:border-[#FF7900]/50 hover:bg-[#202020] rounded-2xl p-6 transition-all duration-200 shadow-lg hover:shadow-[#FF7900]/10 flex flex-col justify-between group cursor-default">
      <div>
        {/* Header tags: Type + Work Mode */}
        <div className="flex items-center justify-between gap-2 mb-3">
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

        {/* Title */}
        <h3 className="text-lg font-bold text-[#F5F5F5] group-hover:text-[#FF7900] transition-colors line-clamp-1 mb-1">
          {opportunity.title}
        </h3>

        {/* Employer */}
        <p className="text-sm font-medium text-[#A1A1A1] mb-4 flex items-center gap-1.5">
          <span>{employerName}</span>
          {opportunity.employerId?.verificationStatus === "VERIFIED" && (
            <svg
              className="w-4 h-4 text-emerald-400 shrink-0"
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
        <p className="text-xs text-[#A1A1A1] line-clamp-2 mb-4 leading-relaxed">
          {opportunity.description}
        </p>

        {/* Key Attributes Grid */}
        <div className="grid grid-cols-2 gap-2 text-xs py-3 border-y border-[#303030] mb-4">
          <div>
            <span className="text-[#707070] block text-[11px] uppercase font-semibold tracking-wider">Stipend</span>
            <span className="text-[#FF7900] font-bold">{stipendDisplay}</span>
          </div>
          <div>
            <span className="text-[#707070] block text-[11px] uppercase font-semibold tracking-wider">Location</span>
            <span className="text-[#F5F5F5] font-medium truncate block">
              {opportunity.location?.city || "Flexible / Remote"}
            </span>
          </div>
          <div>
            <span className="text-[#707070] block text-[11px] uppercase font-semibold tracking-wider">Duration</span>
            <span className="text-[#F5F5F5] font-medium">
              {opportunity.durationWeeks ? `${opportunity.durationWeeks} weeks` : "Flexible"}
            </span>
          </div>
          <div>
            <span className="text-[#707070] block text-[11px] uppercase font-semibold tracking-wider">Deadline</span>
            <span className={`${isExpired ? "text-rose-400 font-semibold" : "text-[#F5F5F5] font-medium"}`}>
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
                className="text-[11px] px-2.5 py-0.5 bg-[#111111] border border-[#303030] text-[#A1A1A1] font-medium rounded-md"
              >
                {skill}
              </span>
            ))}
            {opportunity.requirements.skills.length > 3 && (
              <span className="text-[11px] px-1.5 py-0.5 text-[#707070]">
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
          className="flex-1 py-2 px-3 text-xs font-semibold text-[#F5F5F5] hover:text-[#FF7900] bg-[#111111] hover:bg-[#202020] border border-[#303030] hover:border-[#FF7900]/40 rounded-xl transition-all text-center cursor-pointer"
        >
          View Details
        </button>

        {isStudent && (
          hasApplied ? (
            <span className="py-2 px-3.5 text-xs font-semibold text-emerald-400 bg-emerald-950/40 border border-emerald-700/50 rounded-xl text-center flex items-center justify-center gap-1.5">
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Applied
            </span>
          ) : isExpired ? (
            <span className="py-2 px-3 text-xs font-semibold text-[#707070] bg-[#111111] border border-[#303030] rounded-xl text-center">
              Closed
            </span>
          ) : (
            <button
              type="button"
              onClick={() => onApply(opportunity)}
              className="py-2 px-5 text-xs font-semibold text-white bg-[#FF7900] hover:bg-[#FF8C24] rounded-xl shadow-md hover:shadow-[#FF7900]/25 transition-all text-center cursor-pointer flex items-center justify-center gap-1"
            >
              Apply Now
            </button>
          )
        )}
      </div>
    </div>
  );
}

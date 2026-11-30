"use client";

import React, { useState, useEffect } from "react";

export default function OpportunityFormModal({
  opportunityToEdit = null,
  onClose,
  onSubmit,
  isSubmitting = false
}) {
  const isEditing = Boolean(opportunityToEdit);

  const [formData, setFormData] = useState({
    title: opportunityToEdit?.title || "",
    type: opportunityToEdit?.type || "INTERNSHIP",
    description: opportunityToEdit?.description || "",
    locationType: opportunityToEdit?.locationType || "ON_SITE",
    city: opportunityToEdit?.location?.city || "",
    state: opportunityToEdit?.location?.state || "",
    stipendAmount: opportunityToEdit?.stipend?.amount ?? 15000,
    stipendFrequency: opportunityToEdit?.stipend?.frequency || "MONTHLY",
    durationWeeks: opportunityToEdit?.durationWeeks ?? 12,
    openings: opportunityToEdit?.openings ?? 2,
    applicationDeadline: opportunityToEdit?.applicationDeadline
      ? new Date(opportunityToEdit.applicationDeadline).toISOString().split("T")[0]
      : "",
    skills: (opportunityToEdit?.skills || opportunityToEdit?.requirements?.skills || []).join(", "),
    minCgpa: opportunityToEdit?.eligibility?.minCgpa ?? opportunityToEdit?.requirements?.minCgpa ?? "",
    status: opportunityToEdit?.status || "OPEN"
  });

  const [errorMessage, setErrorMessage] = useState("");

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

  const handleChange = (field, value) => {
    setFormData((prev) => ({ ...prev, [field]: value }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErrorMessage("");

    if (!formData.title.trim()) {
      setErrorMessage("Please enter an opportunity title.");
      return;
    }
    if (!formData.description.trim()) {
      setErrorMessage("Please enter a role description.");
      return;
    }

    const payload = {
      title: formData.title.trim(),
      type: formData.type,
      description: formData.description.trim(),
      locationType: formData.locationType,
      location: formData.locationType === "REMOTE"
        ? "Remote"
        : [formData.city.trim(), formData.state.trim()].filter(Boolean).join(", ") || (formData.locationType === "HYBRID" ? "Hybrid" : "On-Site"),
      duration: `${Number(formData.durationWeeks) || 12} Weeks`,
      durationWeeks: Number(formData.durationWeeks) || 12,
      openings: Number(formData.openings) || 1,
      openPositions: Number(formData.openings) || 1,
      skills: formData.skills
        ? formData.skills.split(",").map((s) => s.trim()).filter(Boolean)
        : [],
      eligibility: {
        minCgpa: formData.minCgpa ? Number(formData.minCgpa) : undefined,
        departments: []
      },
      stipend: {
        amount: Number(formData.stipendAmount) || 0,
        currency: "INR",
        frequency: formData.stipendFrequency,
        period: formData.stipendFrequency
      },
      applicationDeadline: formData.applicationDeadline ? new Date(formData.applicationDeadline) : undefined,
      requirements: {
        skills: formData.skills
          ? formData.skills.split(",").map((s) => s.trim()).filter(Boolean)
          : [],
        minCgpa: formData.minCgpa ? Number(formData.minCgpa) : undefined
      },
      status: formData.status
    };

    try {
      await onSubmit(payload);
    } catch (err) {
      setErrorMessage(err.data?.message || err.data?.error || err.message || "Failed to save opportunity.");
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm overflow-y-auto"
      onClick={onClose}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-labelledby="opportunity-form-title"
        className="bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl w-full max-w-2xl max-h-[92vh] overflow-y-auto shadow-2xl p-6 sm:p-8 text-[var(--wl-text)] my-8"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between border-b border-[var(--wl-border)] pb-4 mb-6">
          <h2 id="opportunity-form-title" className="text-xl font-bold text-[var(--wl-text)]">
            {isEditing ? "Edit Opportunity Posting" : "Create New Opportunity"}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form dialog"
            className="p-2 text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] rounded-lg hover:bg-[var(--wl-surface-alt)]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {errorMessage && (
          <div className="mb-4 p-3 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-500 text-xs">
            {errorMessage}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-4 text-xs">
          {/* Title */}
          <div>
            <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
              Opportunity Title *
            </label>
            <input
              type="text"
              required
              value={formData.title}
              onChange={(e) => handleChange("title", e.target.value)}
              placeholder="e.g. Full Stack Developer Intern"
              className="w-full px-3.5 py-2.5 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Type & Status */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Opportunity Program
              </label>
              <select
                value={formData.type}
                onChange={(e) => handleChange("type", e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
              >
                <option value="INTERNSHIP">Internship</option>
                <option value="APPRENTICESHIP">AEDP Apprenticeship</option>
                <option value="COOP">Co-Op</option>
              </select>
            </div>
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Posting Status
              </label>
              <select
                value={formData.status}
                onChange={(e) => handleChange("status", e.target.value)}
                className="w-full px-3.5 py-2.5 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
              >
                <option value="OPEN">Open (Accepting Applicants)</option>
                <option value="DRAFT">Draft (Not Visible to Students)</option>
                <option value="CLOSED">Closed</option>
              </select>
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
              Role Description & Key Responsibilities *
            </label>
            <textarea
              rows={4}
              required
              value={formData.description}
              onChange={(e) => handleChange("description", e.target.value)}
              placeholder="Outline project deliverables, day-to-day tasks, mentorship provided..."
              className="w-full px-3.5 py-2.5 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Work Mode & Location */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Work Mode
              </label>
              <select
                value={formData.locationType}
                onChange={(e) => handleChange("locationType", e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
              >
                <option value="ON_SITE">On-Site</option>
                <option value="HYBRID">Hybrid</option>
                <option value="REMOTE">Remote</option>
              </select>
            </div>
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                City
              </label>
              <input
                type="text"
                value={formData.city}
                onChange={(e) => handleChange("city", e.target.value)}
                placeholder="e.g. Pune"
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                State
              </label>
              <input
                type="text"
                value={formData.state}
                onChange={(e) => handleChange("state", e.target.value)}
                placeholder="e.g. Maharashtra"
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Compensation & Duration */}
          <div className="grid grid-cols-1 sm:grid-cols-4 gap-3">
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Stipend (INR)
              </label>
              <input
                type="number"
                min="0"
                value={formData.stipendAmount}
                onChange={(e) => handleChange("stipendAmount", e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Frequency
              </label>
              <select
                value={formData.stipendFrequency}
                onChange={(e) => handleChange("stipendFrequency", e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
              >
                <option value="MONTHLY">Monthly</option>
                <option value="LUMPSUM">Lumpsum</option>
                <option value="WEEKLY">Weekly</option>
              </select>
            </div>
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Duration (Weeks)
              </label>
              <input
                type="number"
                min="1"
                value={formData.durationWeeks}
                onChange={(e) => handleChange("durationWeeks", e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Openings
              </label>
              <input
                type="number"
                min="1"
                value={formData.openings}
                onChange={(e) => handleChange("openings", e.target.value)}
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Requirements: Skills & Min CGPA */}
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div className="sm:col-span-2">
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Required Skills (Comma separated)
              </label>
              <input
                type="text"
                value={formData.skills}
                onChange={(e) => handleChange("skills", e.target.value)}
                placeholder="e.g. React, Node.js, Python, Git"
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500"
              />
            </div>
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Min. CGPA (Optional)
              </label>
              <input
                type="number"
                step="0.1"
                min="0"
                max="10"
                value={formData.minCgpa}
                onChange={(e) => handleChange("minCgpa", e.target.value)}
                placeholder="e.g. 7.5"
                className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500"
              />
            </div>
          </div>

          {/* Deadline */}
          <div>
            <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
              Application Deadline
            </label>
            <input
              type="date"
              value={formData.applicationDeadline}
              onChange={(e) => handleChange("applicationDeadline", e.target.value)}
              className="w-full px-3.5 py-2 bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl text-sm text-[var(--wl-text)] focus:outline-none focus:border-orange-500"
            />
          </div>

          {/* Actions */}
          <div className="flex justify-end gap-3 pt-4 border-t border-[var(--wl-border)]">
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
                  Saving...
                </>
              ) : isEditing ? (
                "Update Opportunity"
              ) : (
                "Publish Opportunity"
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

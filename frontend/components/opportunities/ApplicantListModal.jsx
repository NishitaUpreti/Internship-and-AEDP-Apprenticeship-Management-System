"use client";

import React, { useState, useEffect } from "react";
import ApplicationStatusBadge from "./ApplicationStatusBadge";
import api, { API_BASE_URL } from "@/lib/api";

export default function ApplicantListModal({
  opportunity,
  onClose
}) {
  const [applicants, setApplicants] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [updatingId, setUpdatingId] = useState(null);
  const [reviewNotes, setReviewNotes] = useState({});

  const oppId = opportunity?._id || opportunity?.id;

  const loadApplicants = async () => {
    if (!oppId) {
      setLoading(false);
      setError("No opportunity specified.");
      return;
    }
    try {
      setLoading(true);
      setError("");
      const res = await api.get(`/api/applications/opportunity/${oppId}`);
      const list =
        (Array.isArray(res) && res) ||
        (Array.isArray(res?.applicants) && res.applicants) ||
        (Array.isArray(res?.applications) && res.applications) ||
        (Array.isArray(res?.data) && res.data) ||
        (Array.isArray(res?.data?.applicants) && res.data.applicants) ||
        (Array.isArray(res?.data?.applications) && res.data.applications) ||
        [];
      setApplicants(list);
    } catch (err) {
      setError(err.message || "Failed to load applicant list.");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadApplicants();
  }, [oppId]);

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

  const handleStatusChange = async (applicationId, newStatus) => {
    try {
      setUpdatingId(applicationId);
      const note = reviewNotes[applicationId] || "";
      const res = await api.patch(`/api/applications/${applicationId}/status`, {
        status: newStatus,
        reviewNotes: note,
        feedback: note
      });

      setApplicants((prev) =>
        prev.map((app) =>
          app._id === applicationId
            ? {
                ...app,
                ...res.application,
                studentId: app.studentId || res.application?.studentId,
                academicProfile: app.academicProfile || res.application?.academicProfile,
                demoAcademicProfile: app.demoAcademicProfile || res.application?.demoAcademicProfile
              }
            : app
        )
      );
    } catch (err) {
      alert(err.message || "Failed to update status");
    } finally {
      setUpdatingId(null);
    }
  };

  const handleDownloadResume = async (resumeId, fileName) => {
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const res = await fetch(`${API_BASE_URL}/api/resumes/${resumeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error("Failed to download resume. Access may be restricted.");
      const blob = await res.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = fileName || "resume";
      document.body.appendChild(a);
      a.click();
      document.body.removeChild(a);
      URL.revokeObjectURL(url);
    } catch (err) {
      alert(err.message || "Failed to download resume");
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
        aria-labelledby="applicant-list-title"
        className="bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl w-full max-w-4xl max-h-[90vh] overflow-y-auto shadow-2xl p-6 sm:p-8 text-[var(--wl-text)] my-8"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between border-b border-[var(--wl-border)] pb-4 mb-6">
          <div>
            <span className="text-xs font-semibold text-orange-400 uppercase tracking-wider">
              Candidate Submissions
            </span>
            <h2 id="applicant-list-title" className="text-xl sm:text-2xl font-bold text-[var(--wl-text)] mt-1">
              Applicants for &ldquo;{opportunity?.title}&rdquo;
            </h2>
            <p className="text-xs text-[var(--wl-text-muted)] mt-1">
              Review verified student profiles, check academic standing, and update application status.
            </p>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close applicants dialog"
            className="p-2 text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] rounded-lg hover:bg-[var(--wl-surface-alt)]"
          >
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {error && (
          <div className="mb-6 p-4 bg-rose-500/15 border border-rose-500/30 rounded-xl text-rose-500 text-xs flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <svg className="w-5 h-5 shrink-0 text-rose-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
              </svg>
              <span>{error}</span>
            </div>
            <button
              type="button"
              onClick={loadApplicants}
              className="px-3 py-1.5 bg-rose-500/15 hover:bg-rose-500/25 text-[var(--wl-text)] font-semibold rounded-lg text-xs transition-colors cursor-pointer shrink-0 self-start sm:self-auto"
            >
              Retry
            </button>
          </div>
        )}

        {loading ? (
          <div className="py-16 text-center text-[var(--wl-text-muted)] flex flex-col items-center justify-center">
            <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm">Retrieving applicant profiles...</p>
          </div>
        ) : error && applicants.length === 0 ? null : applicants.length === 0 ? (
          <div className="py-16 text-center text-[var(--wl-text-muted)] bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-2xl">
            <svg className="w-12 h-12 mx-auto text-[var(--wl-text-subtle)] mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
            <p className="text-base font-semibold text-[var(--wl-text-secondary)]">No applicants yet</p>
            <p className="text-xs text-[var(--wl-text-subtle)] mt-1">
              Students will appear here once they submit applications for this role.
            </p>
          </div>
        ) : (
          <div className="space-y-4">
            <div className="text-xs font-semibold text-[var(--wl-text-muted)] flex items-center justify-between">
              <span>Total Applicants: <strong className="text-orange-400">{applicants.length}</strong></span>
              <button
                type="button"
                onClick={loadApplicants}
                className="text-[11px] text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] flex items-center gap-1 cursor-pointer"
              >
                <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
                </svg>
                Refresh
              </button>
            </div>

            {applicants.map((application) => {
              const student = application.studentId || {};
              const academic = application.academicProfile || application.demoAcademicProfile || {};
              const studentName = student.name || "Student Candidate";
              const rollNumber =
                student.registrationNumber ||
                student.universityId ||
                student.uid ||
                student.studentId ||
                academic.registrationNumber ||
                academic.studentId ||
                "—";
              const cgpa =
                academic.cgpa !== undefined && academic.cgpa !== null && academic.cgpa !== "—"
                  ? academic.cgpa
                  : student.cgpa !== undefined && student.cgpa !== null
                  ? student.cgpa
                  : "—";
              const major =
                academic.branch ||
                academic.major ||
                academic.department ||
                student.department ||
                student.major ||
                "Engineering";
              const semester = academic.semester ? `Sem ${academic.semester}` : null;
              const isVerified = Boolean(academic.isDemoVerified);

              return (
                <div
                  key={application._id}
                  className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-5 border-[var(--wl-border)] transition-all"
                >
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[var(--wl-border)] pb-3 mb-3">
                    <div>
                      <div className="flex items-center gap-2 flex-wrap">
                        <h4 className="text-base font-bold text-[var(--wl-text)]">{studentName}</h4>
                        <span className="text-xs font-mono text-[var(--wl-text-muted)] bg-[var(--wl-surface)] px-2 py-0.5 rounded border border-[var(--wl-border)]">
                          ID: {rollNumber}
                        </span>
                        {isVerified && (
                          <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-emerald-500/15 border border-emerald-500/30 text-emerald-500">
                            NEP VERIFIED
                          </span>
                        )}
                      </div>
                      <p className="text-xs text-[var(--wl-text-muted)] mt-1">
                        <span className="text-[var(--wl-text-secondary)]">{student.email || "No email"}</span> • {major} {semester ? `• ${semester}` : ""} • CGPA:{" "}
                        <strong className="text-emerald-500 font-semibold">{cgpa}</strong>
                      </p>
                    </div>

                    <div className="flex items-center gap-2">
                      <ApplicationStatusBadge status={application.status} />
                      <span className="text-[11px] text-[var(--wl-text-subtle)]">
                        Applied {new Date(application.appliedAt || application.createdAt).toLocaleDateString()}
                      </span>
                    </div>
                  </div>

                  {/* Cover Note */}
                  {application.coverNote && (
                    <div className="text-xs text-[var(--wl-text-secondary)] bg-[var(--wl-surface)] p-3 rounded-lg border border-[var(--wl-border)] mb-3">
                      <span className="text-[var(--wl-text-subtle)] font-semibold block mb-1">Statement / Cover Note:</span>
                      <p className="whitespace-pre-line">{application.coverNote}</p>
                    </div>
                  )}

                  {/* Resume Download */}
                  <div className="mb-3">
                    {application.resumeId ? (
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          handleDownloadResume(application.resumeId, application.resumeFileName);
                        }}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-blue-500 hover:text-white bg-blue-500/15 hover:bg-blue-500/15 border border-blue-500/30 rounded-lg transition-colors cursor-pointer"
                      >
                        <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        View Resume
                        {application.resumeFileName && (
                          <span className="text-blue-500 font-normal truncate max-w-[120px]">
                            ({application.resumeFileName})
                          </span>
                        )}
                      </button>
                    ) : (
                      <span className="text-[11px] text-[var(--wl-text-subtle)] italic flex items-center gap-1">
                        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                        </svg>
                        No resume uploaded
                      </span>
                    )}
                  </div>

                  {/* Review / Status Action Bar */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-2">
                    <div className="flex-1">
                      <input
                        type="text"
                        placeholder="Internal review note (optional)..."
                        value={reviewNotes[application._id] || ""}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({
                            ...prev,
                            [application._id]: e.target.value
                          }))
                        }
                        className="w-full px-3 py-1.5 bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-lg text-xs text-[var(--wl-text-secondary)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-orange-500"
                      />
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      {updatingId === application._id ? (
                        <div className="text-xs text-orange-400 font-medium flex items-center gap-1.5 px-3 py-1.5">
                          <div className="w-3.5 h-3.5 border-2 border-orange-400 border-t-transparent rounded-full animate-spin" />
                          Updating...
                        </div>
                      ) : (
                        <>
                          {application.status !== "SHORTLISTED" && application.status !== "OFFERED" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStatusChange(application._id, "SHORTLISTED");
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-purple-500 hover:text-white bg-purple-500/15 hover:bg-purple-500/15 border border-purple-500/30 rounded-lg transition-colors cursor-pointer"
                            >
                              Shortlist
                            </button>
                          )}

                          {application.status !== "OFFERED" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStatusChange(application._id, "OFFERED");
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-emerald-500 hover:text-white bg-emerald-500/15 hover:bg-emerald-500/15 border border-emerald-500/30 rounded-lg transition-colors cursor-pointer"
                            >
                              Extend Offer
                            </button>
                          )}

                          {application.status !== "REJECTED" && (
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleStatusChange(application._id, "REJECTED");
                              }}
                              className="px-3 py-1.5 text-xs font-semibold text-rose-500 hover:text-white bg-rose-500/15 hover:bg-rose-500/15 border border-rose-500/30 rounded-lg transition-colors cursor-pointer"
                            >
                              Reject
                            </button>
                          )}
                        </>
                      )}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}

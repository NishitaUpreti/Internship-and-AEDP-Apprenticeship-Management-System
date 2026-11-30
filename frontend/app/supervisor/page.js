"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import { useCurrentUser } from "../../lib/useCurrentUser";
import api from "../../lib/api";

function subscribeHash(cb) {
  window.addEventListener("hashchange", cb);
  window.addEventListener("popstate", cb);
  window.addEventListener("p15_nav", cb);
  return () => {
    window.removeEventListener("hashchange", cb);
    window.removeEventListener("popstate", cb);
    window.removeEventListener("p15_nav", cb);
  };
}
function getHashSnapshot() {
  return window.location.hash;
}
function getHashServerSnapshot() {
  return "";
}

export default function SupervisorDashboard() {
  const user = useCurrentUser();
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot, getHashServerSnapshot);
  const activeSection = hash.startsWith("#") ? hash.slice(1) : "";

  const [stats, setStats] = useState({
    completedEvaluations: 0,
    pendingHourLogs: 0
  });

  const [pendingHours, setPendingHours] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [verifyingId, setVerifyingId] = useState(null);
  const [remarks, setRemarks] = useState({});
  const [actionAlert, setActionAlert] = useState(null);

  // Evaluation Form state
  const [evalForm, setEvalForm] = useState({
    agreementId: "",
    score: 85,
    remarks: ""
  });
  const [isSubmittingEval, setIsSubmittingEval] = useState(false);

  // Smooth scroll to target section when hash changes or on navigation event
  useEffect(() => {
    function scrollToTarget() {
      const currentHash = window.location.hash.startsWith("#") ? window.location.hash.slice(1) : "";
      const targetId = currentHash || "dashboard";
      const el = document.getElementById(targetId);
      if (el) {
        el.scrollIntoView({ behavior: "smooth", block: "start" });
      } else if (!currentHash) {
        window.scrollTo({ top: 0, behavior: "smooth" });
      }
    }

    const timer = setTimeout(scrollToTarget, 60);

    window.addEventListener("p15_nav", scrollToTarget);
    window.addEventListener("hashchange", scrollToTarget);
    window.addEventListener("popstate", scrollToTarget);

    return () => {
      clearTimeout(timer);
      window.removeEventListener("p15_nav", scrollToTarget);
      window.removeEventListener("hashchange", scrollToTarget);
      window.removeEventListener("popstate", scrollToTarget);
    };
  }, [activeSection]);

  // Programmatic navigation for dashboard action links and cards
  const navigateToSection = (sectionId) => {
    const targetHash = sectionId ? `#${sectionId}` : "";
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, "", `/supervisor${targetHash}`);
    }
    window.dispatchEvent(new Event("p15_nav"));
    window.dispatchEvent(new Event("hashchange"));
    const el = document.getElementById(sectionId || "dashboard");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  useEffect(() => {
    let isMounted = true;
    async function fetchSupervisorData() {
      try {
        const [statsRes, hoursRes, agreementsRes] = await Promise.all([
          api.get("/api/dashboard/stats").catch(() => null),
          api.get("/api/hours/pending").catch(() => null),
          api.get("/api/agreements/my").catch(() => null)
        ]);

        if (isMounted) {
          if (statsRes?.stats) setStats(statsRes.stats);
          if (agreementsRes?.agreements) {
            setAgreements(agreementsRes.agreements);
            if (agreementsRes.agreements.length > 0) {
              setEvalForm((prev) => ({
                ...prev,
                agreementId: prev.agreementId || agreementsRes.agreements[0]._id
              }));
            }
          }
          if (hoursRes?.pendingLogs) {
            setPendingHours(hoursRes.pendingLogs);
            if (hoursRes.pendingLogs.length > 0 && hoursRes.pendingLogs[0].agreementId?._id) {
              setEvalForm((prev) => ({
                ...prev,
                agreementId: prev.agreementId || hoursRes.pendingLogs[0].agreementId._id
              }));
            }
          }
        }
      } catch (err) {
        console.error("Failed to load supervisor data:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchSupervisorData();
    return () => {
      isMounted = false;
    };
  }, []);

  const refreshData = async () => {
    try {
      const [statsRes, hoursRes, agreementsRes] = await Promise.all([
        api.get("/api/dashboard/stats").catch(() => null),
        api.get("/api/hours/pending").catch(() => null),
        api.get("/api/agreements/my").catch(() => null)
      ]);

      if (statsRes?.stats) setStats(statsRes.stats);
      if (hoursRes?.pendingLogs) setPendingHours(hoursRes.pendingLogs);
      if (agreementsRes?.agreements) setAgreements(agreementsRes.agreements);
    } catch (err) {
      console.error("Failed to refresh supervisor data:", err);
    }
  };

  const handleVerify = async (hourLogId, decision) => {
    try {
      const userRemark = (remarks[hourLogId] || "").trim();
      if (decision === "REJECTED" && !userRemark) {
        alert("A rejection reason is required to explain why this work hour log is rejected.");
        return;
      }
      setVerifyingId(hourLogId);
      const note = decision === "APPROVED"
        ? (userRemark || "Verified by supervisor.")
        : userRemark;
      await api.post(`/api/hours/${hourLogId}/verify`, {
        decision,
        remarks: note
      });
      setActionAlert({
        type: "success",
        text: `Hour log successfully ${decision === "APPROVED" ? "approved" : "rejected"}.`
      });
      setRemarks((prev) => {
        const next = { ...prev };
        delete next[hourLogId];
        return next;
      });
      await refreshData();
    } catch (err) {
      alert(err.message || "Failed to verify hour log.");
    } finally {
      setVerifyingId(null);
    }
  };

  const handleEvalSubmit = async (e) => {
    e.preventDefault();
    if (!evalForm.agreementId) {
      alert("Agreement ID is required for performance evaluation.");
      return;
    }

    try {
      setIsSubmittingEval(true);
      await api.post("/api/evaluations", {
        agreementId: evalForm.agreementId,
        score: Number(evalForm.score),
        remarks: evalForm.remarks,
        status: "COMPLETED"
      });
      setActionAlert({
        type: "success",
        text: "Student evaluation score & feedback submitted successfully!"
      });
      setEvalForm((prev) => ({ ...prev, remarks: "" }));
      await refreshData();
    } catch (err) {
      alert(err.message || "Failed to submit evaluation.");
    } finally {
      setIsSubmittingEval(false);
    }
  };

  // Derive unique students from agreements and pending logs
  const assignedStudents = React.useMemo(() => {
    const map = new Map();
    agreements.forEach((agr) => {
      if (agr.studentId?._id) {
        map.set(agr.studentId._id, {
          student: agr.studentId,
          agreement: agr,
          status: agr.status
        });
      }
    });
    pendingHours.forEach((log) => {
      if (log.studentId?._id && !map.has(log.studentId._id)) {
        map.set(log.studentId._id, {
          student: log.studentId,
          agreement: log.agreementId,
          status: "ACTIVE"
        });
      }
    });
    return Array.from(map.values());
  }, [agreements, pendingHours]);

  return (
    <div className="space-y-6 text-gray-100">
      {/* Toast Alert */}
      {actionAlert && (
        <div className="p-4 rounded-xl border bg-emerald-950/60 border-emerald-800 text-emerald-300 flex justify-between items-center text-xs">
          <span>{actionAlert.text}</span>
          <button type="button" onClick={() => setActionAlert(null)} className="uppercase font-bold">
            Dismiss
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div
        id="dashboard"
        className={`p-6 rounded-2xl bg-gradient-to-r from-[#171717] to-[#111111] border shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 scroll-mt-20 transition-all ${
          activeSection === "" || activeSection === "dashboard"
            ? "border-orange-500/30 ring-1 ring-orange-500/20"
            : "border-gray-800"
        }`}
      >
        <div>
          <span className="text-xs uppercase font-bold text-purple-400 tracking-wider">
            Industry Supervisor Portal
          </span>
          <h1 className="text-2xl font-extrabold text-white mt-1">
            {user?.name || "Industry Mentor"}
          </h1>
          <p className="text-xs text-gray-400 mt-1 flex items-center gap-2">
            <span>Worksite Mentor & Evaluator</span>
            <span>|</span>
            <span>
              UID: <span className="text-purple-300 font-mono font-bold">{user?.uid || "INS-000001"}</span>
            </span>
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-purple-900/40 border border-purple-700/50 text-purple-300 text-xs font-semibold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-purple-400 animate-pulse"></span>
          Mentorship Status: ACTIVE
        </div>
      </div>

      {/* Overview Cards (Interactive Jump Links) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("students")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("students");
            }
          }}
          className="p-4 rounded-xl bg-[#181c22] border border-gray-800 hover:border-orange-500/40 hover:bg-[#202020] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-gray-400 font-medium uppercase tracking-wider block">Assigned Mentees</span>
          <p className="text-2xl font-bold text-purple-400 mt-1">{assignedStudents.length}</p>
          <span className="text-[10px] text-gray-500 mt-1 block">Active industry interns</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("hours")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("hours");
            }
          }}
          className="p-4 rounded-xl bg-[#181c22] border border-gray-800 hover:border-orange-500/40 hover:bg-[#202020] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-gray-400 font-medium uppercase tracking-wider block">Pending Hour Approvals</span>
          <p className="text-2xl font-bold text-orange-400 mt-1">{stats.pendingHourLogs}</p>
          <span className="text-[10px] text-gray-500 mt-1 block">Awaiting biometric/worksite sign-off</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("evaluations")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("evaluations");
            }
          }}
          className="p-4 rounded-xl bg-[#181c22] border border-gray-800 hover:border-orange-500/40 hover:bg-[#202020] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-gray-400 font-medium uppercase tracking-wider block">Completed Evaluations</span>
          <p className="text-2xl font-bold text-emerald-400 mt-1">{stats.completedEvaluations}</p>
          <span className="text-[10px] text-gray-500 mt-1 block">Workplace rubrics recorded</span>
        </div>
      </div>

      {/* Assigned Students Section */}
      <div
        id="students"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "students"
            ? "bg-[#1a1f27] border-orange-500/30 shadow-orange-900/10 shadow-lg"
            : "bg-[#181c22] border-gray-800"
        }`}
      >
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base font-bold text-white mb-0.5">Assigned Industry Mentees</h2>
            <p className="text-xs text-gray-400">Students completing accredited industrial training under your mentorship</p>
          </div>
          <span className="text-xs font-mono text-gray-400">{assignedStudents.length} Students</span>
        </div>

        {loading ? (
          <div className="py-8 text-center text-gray-400 text-xs">Loading mentees...</div>
        ) : assignedStudents.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-gray-700/80 rounded-xl text-xs text-gray-400">
            <p className="font-semibold text-gray-300">No active students currently assigned.</p>
            <p className="text-[11px] mt-1 text-gray-500">Mentees will appear here once tripartite agreements are initiated.</p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[#303030] text-gray-400 uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3">Student Name</th>
                  <th className="py-3 px-3">University ID</th>
                  <th className="py-3 px-3">Agreement / Role</th>
                  <th className="py-3 px-3">Placement Status</th>
                  <th className="py-3 px-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#303030]">
                {assignedStudents.map(({ student, agreement, status }) => (
                  <tr key={student._id} className="hover:bg-[#1f242c] transition-colors">
                    <td className="py-3 px-3">
                      <div className="font-semibold text-white">{student.name}</div>
                      <div className="text-gray-400 text-[11px]">{student.email}</div>
                    </td>
                    <td className="py-3 px-3 font-mono text-gray-300">
                      {student.studentId || student.universityId || "N/A"}
                    </td>
                    <td className="py-3 px-3 text-gray-300">
                      {agreement?.offerId?.opportunityId?.title || agreement?.templateVersion || "Industrial Training"}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-emerald-950/60 text-emerald-300 border border-emerald-800/60">
                        {status || "ACTIVE"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (agreement?._id) {
                            setEvalForm((prev) => ({ ...prev, agreementId: agreement._id }));
                          }
                          navigateToSection("evaluations");
                        }}
                        className="px-2.5 py-1 text-[11px] font-semibold bg-purple-950/60 hover:bg-purple-900/60 text-purple-300 border border-purple-800/60 rounded-lg transition-colors cursor-pointer"
                      >
                        Evaluate
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Hour Verification Section */}
      <div
        id="hours"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "hours"
            ? "bg-[#1a1f27] border-orange-500/30 shadow-orange-900/10 shadow-lg"
            : "bg-[#181c22] border-gray-800"
        }`}
      >
        <div className="flex justify-between items-center mb-4">
          <div>
            <h2 className="text-base font-bold text-white mb-0.5">Verify Student Work Hours & Attendance</h2>
            <p className="text-xs text-gray-400">Review submitted student logs and validate industrial training hours</p>
          </div>
          <span className="text-xs font-mono text-gray-400">{pendingHours.length} Pending</span>
        </div>

        {loading ? (
          <div className="py-8 text-center text-gray-400 text-xs">Loading logs...</div>
        ) : pendingHours.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-gray-700/80 rounded-xl text-xs text-gray-400">
            <p className="font-semibold text-gray-300">All student hours are currently verified.</p>
            <p className="text-[11px] mt-1 text-gray-500">New logs will appear here when students record shifts.</p>
          </div>
        ) : (
          <div className="space-y-3">
            {pendingHours.map((log) => (
              <div key={log._id} className="bg-[#111111] border border-[#303030] rounded-xl p-4 text-xs space-y-2.5">
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 border-b border-[#222830] pb-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-white">{log.studentId?.name || "Student"}</span>
                    <span className="text-gray-400 font-mono text-[11px]">
                      ({log.studentId?.registrationNumber || log.studentId?.studentId || log.studentId?.universityId || "N/A"})
                    </span>
                    {log.isTest && (
                      <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-950/80 text-amber-300 border border-amber-700/60 uppercase tracking-wider inline-flex items-center gap-1">
                        <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                        QA Test Data
                      </span>
                    )}
                  </div>
                  <div className="text-gray-300 font-semibold whitespace-nowrap">
                    {new Date(log.date).toLocaleDateString()} — <span className="text-orange-400">{log.hours} Hours</span>
                  </div>
                </div>

                {/* Context Row: Employer, Role, Dept, Submitted */}
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[#A1A1A1] py-0.5">
                  {log.agreementId?.employerId && (
                    <span className="flex items-center gap-1 text-gray-300">
                      <span className="text-gray-500">Employer:</span>
                      <span className="font-medium text-white">{log.agreementId.employerId.organisationName || log.agreementId.employerId.companyName || log.agreementId.employerId.name}</span>
                    </span>
                  )}
                  {log.agreementId?.offerId?.opportunityId?.title && (
                    <span className="flex items-center gap-1 text-gray-300">
                      <span className="text-gray-500">Role:</span>
                      <span className="font-medium text-orange-300">{log.agreementId.offerId.opportunityId.title}</span>
                    </span>
                  )}
                  {log.studentId?.department && (
                    <span className="flex items-center gap-1 text-gray-400">
                      <span className="text-gray-500">Dept:</span>
                      <span>{log.studentId.department}</span>
                    </span>
                  )}
                  {log.submittedAt && (
                    <span className="flex items-center gap-1 text-gray-400 text-[10px]">
                      <span className="text-gray-500">Submitted:</span>
                      <span>{new Date(log.submittedAt).toLocaleDateString()} at {new Date(log.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                    </span>
                  )}
                </div>

                {/* Previous Rejection Callout */}
                {log.isResubmitted && log.previousRejection && (
                  <div className="bg-rose-950/40 border border-rose-800/60 rounded-lg p-2.5 text-[11px] space-y-1">
                    <div className="flex items-center justify-between gap-1 text-rose-300 font-semibold">
                      <span className="flex items-center gap-1">
                        <svg className="w-3.5 h-3.5 text-rose-400 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                        </svg>
                        Previously Rejected & Resubmitted
                      </span>
                      <span className="text-[10px] text-gray-400 font-normal">
                        {new Date(log.previousRejection.verifiedAt).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="text-gray-300 italic pl-4">
                      &ldquo;{log.previousRejection.remarks || "No rejection remarks recorded."}&rdquo;
                    </p>
                  </div>
                )}

                <p className="text-gray-400 text-xs break-words">{log.description || "Routine tasks"}</p>

                <div className="flex flex-col sm:flex-row gap-2 pt-2 items-center">
                  <input
                    type="text"
                    placeholder="Feedback / Verification remark..."
                    value={remarks[log._id] || ""}
                    onChange={(e) => setRemarks((prev) => ({ ...prev, [log._id]: e.target.value }))}
                    className="flex-1 px-3 py-1.5 bg-[#202020] border border-[#303030] rounded-lg text-xs text-gray-200"
                  />
                  <div className="flex gap-2">
                    <button
                      type="button"
                      disabled={verifyingId === log._id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleVerify(log._id, "APPROVED");
                      }}
                      className="px-3 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Approve
                    </button>
                    <button
                      type="button"
                      disabled={verifyingId === log._id}
                      onClick={(e) => {
                        e.stopPropagation();
                        handleVerify(log._id, "REJECTED");
                      }}
                      className="px-3 py-1.5 bg-rose-700 hover:bg-rose-600 text-white font-bold rounded-lg transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      Reject
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Performance Evaluations Section */}
      <div
        id="evaluations"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "evaluations"
            ? "bg-[#1a1f27] border-orange-500/30 shadow-orange-900/10 shadow-lg"
            : "bg-[#181c22] border-gray-800"
        }`}
      >
        <h2 className="text-base font-bold text-white mb-1">Submit Student Performance Evaluation</h2>
        <p className="text-xs text-gray-400 mb-4">Record official workplace rubric scores for academic credit validation</p>

        <form onSubmit={handleEvalSubmit} className="bg-[#111111] border border-[#303030] rounded-xl p-5 text-xs space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block uppercase font-bold text-gray-400 tracking-wider mb-1.5">
                Agreement / Student Mentee *
              </label>
              {agreements.length > 0 ? (
                <select
                  required
                  value={evalForm.agreementId}
                  onChange={(e) => setEvalForm((prev) => ({ ...prev, agreementId: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#202020] border border-[#303030] rounded-lg text-gray-100 focus:outline-none focus:border-purple-500"
                >
                  <option value="">Select student placement agreement</option>
                  {agreements.map((a) => (
                    <option key={a._id} value={a._id}>
                      {a.studentId?.name || "Student"} — {a.offerId?.opportunityId?.title || "Internship"} ({a._id.slice(-6)})
                    </option>
                  ))}
                </select>
              ) : (
                <input
                  type="text"
                  required
                  placeholder="Enter Agreement ID"
                  value={evalForm.agreementId}
                  onChange={(e) => setEvalForm((prev) => ({ ...prev, agreementId: e.target.value }))}
                  className="w-full px-3 py-2 bg-[#202020] border border-[#303030] rounded-lg text-gray-100"
                />
              )}
            </div>

            <div>
              <label className="block uppercase font-bold text-gray-400 tracking-wider mb-1.5">
                Performance Score (0 - 100) *
              </label>
              <input
                type="number"
                required
                min="0"
                max="100"
                value={evalForm.score}
                onChange={(e) => setEvalForm((prev) => ({ ...prev, score: e.target.value }))}
                className="w-full px-3 py-2 bg-[#202020] border border-[#303030] rounded-lg text-gray-100"
              />
            </div>
          </div>

          <div>
            <label className="block uppercase font-bold text-gray-400 tracking-wider mb-1.5">
              Mentor Evaluation Feedback & Assessment
            </label>
            <textarea
              rows={3}
              placeholder="Detail technical competence, attendance diligence, problem solving, and workplace conduct..."
              value={evalForm.remarks}
              onChange={(e) => setEvalForm((prev) => ({ ...prev, remarks: e.target.value }))}
              className="w-full px-3.5 py-2 bg-[#202020] border border-[#303030] rounded-lg text-gray-100"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSubmittingEval}
              className="px-5 py-2 bg-purple-600 hover:bg-purple-500 text-white font-bold rounded-lg transition-colors disabled:opacity-50"
            >
              {isSubmittingEval ? "Saving Evaluation..." : "Submit Performance Evaluation"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

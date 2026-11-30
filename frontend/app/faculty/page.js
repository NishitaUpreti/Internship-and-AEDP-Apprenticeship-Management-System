"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import { useCurrentUser } from "../../lib/useCurrentUser";
import api from "../../lib/api";

// ---------------------------------------------------------------------------
// Hash tracking (SSR-safe, single-click reactive)
// ---------------------------------------------------------------------------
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
  return typeof window !== "undefined" ? window.location.hash : "";
}
function getHashServerSnapshot() {
  return "";
}

// Map hash → section id
const SECTION_MAP = {
  "":             "dashboard",
  "#students":    "students",
  "#agreements":  "agreements",
  "#credits":     "credits",
  "#evaluations": "evaluations",
};

// ---------------------------------------------------------------------------
// Small reusable components
// ---------------------------------------------------------------------------
function SectionHeader({ title, subtitle, count }) {
  return (
    <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-5">
      <div>
        <h2 className="text-base font-bold text-[var(--wl-text)]">{title}</h2>
        {subtitle && <p className="text-xs text-[var(--wl-text-muted)] mt-0.5">{subtitle}</p>}
      </div>
      {count !== undefined && (
        <span className="text-xs font-mono text-[var(--wl-text-muted)]">{count} Records</span>
      )}
    </div>
  );
}

function EmptyState({ title, sub }) {
  return (
    <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
      <p className="font-semibold text-[var(--wl-text-secondary)]">{title}</p>
      {sub && <p className="text-[11px] mt-1 text-[var(--wl-text-subtle)]">{sub}</p>}
    </div>
  );
}

function StatusBadge({ status }) {
  const map = {
    PENDING:          "bg-amber-500/15 text-amber-500 border-amber-500/30",
    APPROVED:         "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
    REJECTED:         "bg-rose-500/15 text-rose-500 border-rose-500/30",
    PENDING_SIGNATURE:"bg-amber-500/15 text-amber-500 border-amber-500/30",
    EXECUTED:         "bg-emerald-500/15 text-emerald-500 border-emerald-500/30",
    COMPLETED:        "bg-cyan-500/15 text-cyan-500 border-cyan-500/30",
    SUBMITTED:        "bg-blue-500/15 text-blue-500 border-blue-500/30",
    DRAFT:            "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border-[var(--wl-border)]",
  };
  const cls = map[status] || "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border-[var(--wl-border)]";
  return (
    <span className={`px-2 py-0.5 rounded text-[10px] font-bold border ${cls}`}>
      {status}
    </span>
  );
}

// ---------------------------------------------------------------------------
// Main page
// ---------------------------------------------------------------------------
export default function FacultyDashboard() {
  const user = useCurrentUser();

  // Active section from URL hash
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot, getHashServerSnapshot);
  const activeSection = SECTION_MAP[hash] ?? "dashboard";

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
      window.history.pushState(null, "", `/faculty${targetHash}`);
    }
    window.dispatchEvent(new Event("p15_nav"));
    window.dispatchEvent(new Event("hashchange"));
    const el = document.getElementById(sectionId || "dashboard");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // ── State ──────────────────────────────────────────────────────────────────
  const [stats, setStats] = useState({
    assignedStudents: 0,
    pendingAgreements: 0,
    pendingCreditApprovals: 0,
    pendingHourLogs: 0,
    activeAgreements: 0,
  });

  const [agreements, setAgreements]           = useState([]);
  const [selectedAgreement, setSelectedAgreement] = useState(null);
  const [pendingHours, setPendingHours]        = useState([]);
  const [creditApprovals, setCreditApprovals]  = useState([]);
  const [evaluations, setEvaluations]          = useState([]);
  const [loading, setLoading]                  = useState(true);
  const [actionNotice, setActionNotice]        = useState(null);
  const [refreshTick, setRefreshTick]          = useState(0);

  const refreshData = () => setRefreshTick((t) => t + 1);

  // ── Fetch ──────────────────────────────────────────────────────────────────
  useEffect(() => {
    let alive = true;

    async function load() {
      try {
        const [statsRes, agrRes, hoursRes, creditsRes, facEvalsRes] = await Promise.all([
          api.get("/api/dashboard/stats").catch(() => null),
          api.get("/api/agreements/my").catch(() => null),
          api.get("/api/hours/pending").catch(() => null),
          api.get("/api/credits/pending").catch(() => null),
          api.get("/api/evaluations/faculty").catch(() => null),
        ]);

        if (!alive) return;

        if (statsRes?.stats)        setStats(statsRes.stats);
        if (agrRes?.agreements)     setAgreements(agrRes.agreements);
        if (hoursRes?.pendingLogs)  setPendingHours(hoursRes.pendingLogs);
        if (creditsRes?.approvals)  setCreditApprovals(creditsRes.approvals);

        if (facEvalsRes?.evaluations) {
          setEvaluations(facEvalsRes.evaluations);
        } else {
          // Fallback to agreement-based evaluations retrieval
          const agrs = agrRes?.agreements || [];
          if (agrs.length > 0) {
            const evalResults = await Promise.all(
              agrs.map((ag) =>
                api.get(`/api/evaluations/agreement/${ag._id}`).catch(() => null)
              )
            );
            if (!alive) return;
            const allEvals = evalResults.flatMap((r) => r?.evaluations || []);
            const seen = new Set();
            setEvaluations(
              allEvals.filter((e) => {
                if (seen.has(e._id)) return false;
                seen.add(e._id);
                return true;
              })
            );
          } else if (alive) {
            setEvaluations([]);
          }
        }
      } catch (err) {
        console.error("Failed to load faculty data:", err);
      } finally {
        if (alive) setLoading(false);
      }
    }

    load();
    return () => { alive = false; };
  }, [refreshTick]);

  // ── Actions ────────────────────────────────────────────────────────────────
  const handleSignAgreement = async (agreementId) => {
    try {
      const res = await api.post(`/api/agreements/${agreementId}/sign`, {
        signatureReference: "FACULTY_VERIFIED_SIGNATURE",
      });
      setActionNotice({ type: "success", text: res.message || "Agreement counter-signed successfully!" });
      await refreshData();
    } catch (err) {
      alert(err.message || "Failed to sign agreement.");
    }
  };

  const handleVerifyHour = async (hourLogId, decision) => {
    let remarks = "";
    if (decision === "REJECTED") {
      const reason = window.prompt("Please provide an appropriate reason for rejecting this work hour log entry:");
      if (!reason || !reason.trim()) {
        alert("A rejection reason is required to reject a work hour entry.");
        return;
      }
      remarks = reason.trim();
    } else {
      remarks = "Reviewed by faculty supervisor.";
    }
    try {
      await api.post(`/api/hours/${hourLogId}/verify`, {
        decision,
        remarks,
      });
      setActionNotice({
        type: "success",
        text: `Hour log ${decision === "APPROVED" ? "approved" : "rejected"} successfully.`,
      });
      await refreshData();
    } catch (err) {
      alert(err.message || "Failed to process hour log.");
    }
  };

  const handleCreditDecision = async (creditId, decision) => {
    let remarks = "";
    if (decision === "REJECTED") {
      const reason = window.prompt("Please provide an appropriate reason for rejecting this academic credit claim:");
      if (!reason || !reason.trim()) {
        alert("A rejection reason is required to reject a credit claim.");
        return;
      }
      remarks = reason.trim();
    }
    try {
      const res = await api.patch(`/api/credits/${creditId}/decision`, { decision, remarks });
      setActionNotice({
        type: "success",
        text: res.message || `Credit ${decision.toLowerCase()} successfully.`,
      });
      await refreshData();
    } catch (err) {
      alert(err.message || "Failed to process credit decision.");
    }
  };

  // ── Derived data ────────────────────────────────────────────────────────────
  // Build a student map from agreements for the Students section
  const studentMap = {};
  agreements.forEach((ag) => {
    const sid = ag.studentId?._id || ag.studentId;
    if (sid && !studentMap[sid]) {
      studentMap[sid] = {
        id: sid,
        name: ag.studentId?.name || "Student",
        email: ag.studentId?.email || "",
        universityId: ag.studentId?.studentId || ag.studentId?.universityId || "—",
        department: ag.studentId?.department || "—",
        agreementStatus: ag.status,
        employer: ag.employerId?.companyName || ag.employerId?.name || "—",
      };
    }
  });
  const supervisedStudents = Object.values(studentMap);

  // ── Render ─────────────────────────────────────────────────────────────────
  return (
    <div className="space-y-6 text-[var(--wl-text)]">
      {/* Toast */}
      {actionNotice && (
        <div
          className={`p-4 rounded-xl border flex justify-between items-center text-xs ${
            actionNotice.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
              : "bg-rose-500/15 border-rose-500/30 text-rose-500"
          }`}
        >
          <span>{actionNotice.text}</span>
          <button type="button" onClick={() => setActionNotice(null)} className="uppercase font-bold opacity-75 hover:opacity-100">
            Dismiss
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div
        id="dashboard-banner"
        className={`p-6 rounded-2xl bg-[var(--wl-surface)] border shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 scroll-mt-20 transition-all ${
          activeSection === "dashboard"
            ? "border-orange-500/30 ring-1 ring-orange-500/20"
            : "border-[var(--wl-border)]"
        }`}
      >
        <div>
          <span className="text-xs uppercase font-bold text-cyan-500 tracking-wider">
            Faculty Supervisor Workspace
          </span>
          <h1 className="text-2xl font-extrabold text-[var(--wl-text)] mt-1">
            Prof. {user?.name || "Faculty Mentor"}
          </h1>
          <p className="text-xs text-[var(--wl-text-muted)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Department: <span className="text-[var(--wl-text-secondary)]">{user?.department || "Computer Science & Engineering"}</span></span>
            <span>|</span>
            <span>UID: <span className="text-cyan-500 font-mono font-bold">{user?.uid || "FAC-000001"}</span></span>
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-cyan-500/15 border border-cyan-500/30 text-cyan-500 text-xs font-semibold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-pulse" />
          Academic Oversight: ACTIVE
        </div>
      </div>

      {/* KPI Cards (Interactive Jump Links) */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-4">
        {[
          { label: "Advised Students",       value: stats.assignedStudents,       color: "text-[var(--wl-text)]",       section: "students" },
          { label: "Pending Agreements",      value: stats.pendingAgreements,      color: "text-orange-400",  section: "agreements" },
          { label: "Pending Credit Approvals",value: stats.pendingCreditApprovals, color: "text-emerald-500", section: "credits" },
          { label: "Pending Hour Logs",       value: stats.pendingHourLogs,        color: "text-cyan-500",     section: "students" },
        ].map(({ label, value, color, section }) => (
          <div
            key={label}
            role="button"
            tabIndex={0}
            onClick={() => navigateToSection(section)}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                e.preventDefault();
                navigateToSection(section);
              }
            }}
            className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
          >
            <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">{label}</span>
            <p className={`text-2xl font-bold mt-1 ${color}`}>{value}</p>
          </div>
        ))}
      </div>

      {/* ── SECTION: Dashboard (default) ─────────────────────────────────── */}
      {activeSection === "dashboard" && (
        <div id="dashboard" className="p-6 rounded-2xl bg-[var(--wl-surface)] border border-[var(--wl-border)]">
          <SectionHeader
            title="Faculty Overview"
            subtitle="Summary of your supervision responsibilities and pending actions"
          />
          <div className="space-y-3 text-sm text-[var(--wl-text-secondary)]">
            <p>Use the sidebar to navigate between your supervised students, tripartite agreements, credit approvals, and final evaluations.</p>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 mt-4">
              {[
                { section: "students",    label: "Supervised Students",   count: supervisedStudents.length,          color: "border-cyan-500/30 hover:border-cyan-500/30" },
                { section: "agreements",  label: "Tripartite Agreements", count: agreements.length,                  color: "border-orange-700/50 hover:border-orange-500" },
                { section: "credits",     label: "Credit Approvals",      count: creditApprovals.filter(c => c.status === "PENDING").length, color: "border-emerald-500/30 hover:border-emerald-500" },
                { section: "evaluations", label: "Final Evaluations",     count: evaluations.length,                 color: "border-purple-500/30 hover:border-purple-500" },
              ].map(({ section: s, label, count, color }) => (
                <div
                  key={s}
                  role="button"
                  tabIndex={0}
                  onClick={() => navigateToSection(s)}
                  onKeyDown={(e) => {
                    if (e.key === "Enter" || e.key === " ") {
                      e.preventDefault();
                      navigateToSection(s);
                    }
                  }}
                  className={`flex justify-between items-center p-4 rounded-xl bg-[var(--wl-recessed)] border ${color} transition-colors cursor-pointer select-none`}
                >
                  <span className="font-semibold text-[var(--wl-text)]">{label}</span>
                  <span className="text-xs font-mono text-[var(--wl-text-muted)]">{count}</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}

      {/* ── SECTION: Supervised Students ─────────────────────────────────── */}
      {activeSection === "students" && (
        <div id="students" className="p-6 rounded-2xl bg-[var(--wl-surface)] border border-[var(--wl-border)]">
          <SectionHeader
            title="Supervised Students"
            subtitle="Students under your academic supervision for internship and AEDP placements"
            count={supervisedStudents.length}
          />
          {loading ? (
            <div className="py-8 text-center text-[var(--wl-text-muted)] text-xs">
              <div className="w-6 h-6 border-2 border-cyan-500/30 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading students…
            </div>
          ) : supervisedStudents.length === 0 ? (
            <EmptyState
              title="No students currently assigned to your supervision."
              sub="Students appear here once placement agreements are created with you as faculty supervisor."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3">Reg. No.</th>
                    <th className="py-3 px-3">Department</th>
                    <th className="py-3 px-3">Partner Organization</th>
                    <th className="py-3 px-3">Agreement Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262e38]">
                  {supervisedStudents.map((s) => (
                    <tr key={String(s.id)} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-3 px-3">
                        <div className="font-semibold text-[var(--wl-text)]">{s.name}</div>
                        <div className="text-[11px] text-[var(--wl-text-muted)]">{s.email}</div>
                      </td>
                      <td className="py-3 px-3 font-mono text-[var(--wl-text-secondary)]">{s.universityId}</td>
                      <td className="py-3 px-3 text-[var(--wl-text-secondary)]">{s.department}</td>
                      <td className="py-3 px-3 text-[var(--wl-text-secondary)]">{s.employer}</td>
                      <td className="py-3 px-3">
                        <StatusBadge status={s.agreementStatus} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── SECTION: Tripartite Agreements ───────────────────────────────── */}
      {activeSection === "agreements" && (
        <div id="agreements" className="p-6 rounded-2xl bg-[var(--wl-surface)] border border-[var(--wl-border)]">
          <SectionHeader
            title="Tripartite Agreements Awaiting Faculty Signature"
            subtitle="Validate and countersign student–employer–university educational agreements"
            count={agreements.length}
          />
          {loading ? (
            <div className="py-8 text-center text-[var(--wl-text-muted)] text-xs">
              <div className="w-6 h-6 border-2 border-cyan-500/30 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading agreements…
            </div>
          ) : agreements.length === 0 ? (
            <EmptyState
              title="No tripartite agreements assigned to your supervision."
              sub="Agreements appear here once employers extend formal offers to your supervised students."
            />
          ) : (
            <div className="space-y-4">
              {/* Work Hour Approvals — nested here as they relate to agreements */}
              {pendingHours.length > 0 && (
                <div className="mb-6">
                  <h3 className="text-sm font-bold text-[var(--wl-text)] mb-3">Student Work Hour Approvals</h3>
                  <div className="space-y-3">
                    {pendingHours.map((log) => (
                      <div key={log._id} className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-4 text-xs space-y-2">
                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2 border-b border-[var(--wl-border)] pb-2">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-bold text-[var(--wl-text)]">{log.studentId?.name || "Student"}</span>
                            <span className="text-[var(--wl-text-muted)] font-mono text-[11px]">
                              ({log.studentId?.registrationNumber || log.studentId?.studentId || log.studentId?.universityId || "N/A"})
                            </span>
                            {log.isTest && (
                              <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 uppercase tracking-wider inline-flex items-center gap-1">
                                <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                                QA Test Data
                              </span>
                            )}
                          </div>
                          <div className="text-[var(--wl-text-secondary)] font-semibold whitespace-nowrap">
                            {new Date(log.date).toLocaleDateString("en-IN")} — <span className="text-orange-400">{log.hours} hrs</span>
                          </div>
                        </div>

                        {/* Context Row: Employer, Role, Dept, Submitted */}
                        <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-[11px] text-[var(--wl-text-muted)] py-0.5">
                          {log.agreementId?.employerId && (
                            <span className="flex items-center gap-1 text-[var(--wl-text-secondary)]">
                              <span className="text-[var(--wl-text-subtle)]">Employer:</span>
                              <span className="font-medium text-[var(--wl-text)]">{log.agreementId.employerId.organisationName || log.agreementId.employerId.companyName || log.agreementId.employerId.name}</span>
                            </span>
                          )}
                          {log.agreementId?.offerId?.opportunityId?.title && (
                            <span className="flex items-center gap-1 text-[var(--wl-text-secondary)]">
                              <span className="text-[var(--wl-text-subtle)]">Role:</span>
                              <span className="font-medium text-orange-300">{log.agreementId.offerId.opportunityId.title}</span>
                            </span>
                          )}
                          {log.studentId?.department && (
                            <span className="flex items-center gap-1 text-[var(--wl-text-muted)]">
                              <span className="text-[var(--wl-text-subtle)]">Dept:</span>
                              <span>{log.studentId.department}</span>
                            </span>
                          )}
                          {log.submittedAt && (
                            <span className="flex items-center gap-1 text-[var(--wl-text-muted)] text-[10px]">
                              <span className="text-[var(--wl-text-subtle)]">Submitted:</span>
                              <span>{new Date(log.submittedAt).toLocaleDateString()} at {new Date(log.submittedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </span>
                          )}
                        </div>

                        {/* Previous Rejection Callout */}
                        {log.isResubmitted && log.previousRejection && (
                          <div className="bg-rose-500/15 border border-rose-500/30 rounded-lg p-2.5 text-[11px] space-y-1">
                            <div className="flex items-center justify-between gap-1 text-rose-500 font-semibold">
                              <span className="flex items-center gap-1">
                                <svg className="w-3.5 h-3.5 text-rose-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
                                </svg>
                                Previously Rejected & Resubmitted
                              </span>
                              <span className="text-[10px] text-[var(--wl-text-muted)] font-normal">
                                {new Date(log.previousRejection.verifiedAt).toLocaleDateString()}
                              </span>
                            </div>
                            <p className="text-[var(--wl-text-secondary)] italic pl-4">
                              &ldquo;{log.previousRejection.remarks || "No rejection remarks recorded."}&rdquo;
                            </p>
                          </div>
                        )}

                        <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3 pt-1">
                          <p className="text-[var(--wl-text-muted)] text-[11px] break-words">{log.description || "Shift work"}</p>
                          <div className="flex gap-2 shrink-0">
                            <button
                              type="button"
                              onClick={() => handleVerifyHour(log._id, "APPROVED")}
                              className="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg text-xs transition-colors"
                            >
                              Endorse
                            </button>
                            <button
                              type="button"
                              onClick={() => handleVerifyHour(log._id, "REJECTED")}
                              className="px-3 py-1 bg-rose-800 hover:bg-rose-700 text-[var(--wl-text)] font-bold rounded-lg text-xs transition-colors"
                            >
                              Reject
                            </button>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                  <div className="border-t border-[var(--wl-border)] mt-5 mb-4" />
                </div>
              )}

              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Partner Organization</th>
                      <th className="py-2.5 px-3">Signatures Status</th>
                      <th className="py-2.5 px-3">Agreement Status</th>
                      <th className="py-2.5 px-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262e38]">
                    {agreements.map((agr) => {
                      const studentSig = agr.signatures?.find((s) => s.signerRole === "STUDENT");
                      const employerSig = agr.signatures?.find((s) => s.signerRole === "EMPLOYER_ADMIN");
                      const facultySig = agr.signatures?.find((s) => s.signerRole === "FACULTY_SUPERVISOR");

                      return (
                        <tr
                          key={agr._id}
                          className="hover:bg-[var(--wl-surface-alt)] transition-colors cursor-pointer"
                          onClick={() => setSelectedAgreement(agr)}
                        >
                          <td className="py-3 px-3 font-semibold text-[var(--wl-text)]">
                            {agr.studentId?.name || "Student"}
                            <span className="block text-[11px] text-[var(--wl-text-muted)] font-normal">
                              {agr.studentId?.uid || agr.studentId?.studentId || agr.studentId?.universityId || "N/A"}
                            </span>
                          </td>
                          <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                            {agr.employerId?.companyName || agr.employerId?.organisationName || agr.employerId?.name || "Employer"}
                          </td>
                          <td className="py-3 px-3">
                            <div className="flex items-center gap-1.5 flex-wrap">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  studentSig?.status === "SIGNED"
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                    : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border border-[var(--wl-border)]"
                                }`}
                              >
                                Student {studentSig?.status === "SIGNED" ? "✓" : "Pending"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  employerSig?.status === "SIGNED"
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                    : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border border-[var(--wl-border)]"
                                }`}
                              >
                                Employer {employerSig?.status === "SIGNED" ? "✓" : "Pending"}
                              </span>
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  facultySig?.status === "SIGNED"
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                    : "bg-amber-500/15 text-amber-500 border border-amber-500/30"
                                }`}
                              >
                                Faculty {facultySig?.status === "SIGNED" ? "✓" : "Awaiting Sign"}
                              </span>
                            </div>
                          </td>
                          <td className="py-3 px-3">
                            <StatusBadge status={agr.status} />
                          </td>
                          <td className="py-3 px-3 text-right">
                            <div className="flex items-center justify-end gap-2" onClick={(e) => e.stopPropagation()}>
                              <button
                                type="button"
                                onClick={() => setSelectedAgreement(agr)}
                                className="px-2.5 py-1 text-[11px] bg-[var(--wl-surface)] hover:bg-[var(--wl-surface-alt)] text-cyan-500 border border-cyan-500/30 rounded-lg transition-colors"
                              >
                                View Details
                              </button>
                              {agr.status !== "EXECUTED" && facultySig?.status !== "SIGNED" ? (
                                <button
                                  type="button"
                                  onClick={() => handleSignAgreement(agr._id)}
                                  className="px-3 py-1 bg-cyan-700 hover:bg-cyan-600 text-white font-bold rounded-lg transition-colors cursor-pointer text-[11px]"
                                >
                                  Countersign
                                </button>
                              ) : agr.status === "EXECUTED" ? (
                                <span className="text-[11px] text-emerald-500 font-semibold">Executed ✓</span>
                              ) : null}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}

          {/* Tripartite Agreement Details Modal */}
          {selectedAgreement && (
            <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
              <div className="bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl w-full max-w-2xl max-h-[90vh] overflow-y-auto shadow-2xl p-6">
                <div className="flex items-center justify-between pb-4 border-b border-[var(--wl-border)] mb-5">
                  <div>
                    <span className="text-xs font-bold uppercase text-cyan-500 tracking-wider">
                      Tripartite Educational Agreement
                    </span>
                    <h2 className="text-lg font-bold text-[var(--wl-text)] mt-0.5">
                      Agreement Details & Countersignature
                    </h2>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSelectedAgreement(null)}
                    className="p-1.5 text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] rounded-lg hover:bg-[var(--wl-surface-alt)] transition"
                  >
                    ✕
                  </button>
                </div>

                <div className="space-y-4 text-xs">
                  {/* Agreement Metadata Card */}
                  <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] grid grid-cols-2 sm:grid-cols-3 gap-3">
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[10px] uppercase font-semibold">Status</span>
                      <div className="mt-1">
                        <StatusBadge status={selectedAgreement.status} />
                      </div>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[10px] uppercase font-semibold">Template Version</span>
                      <span className="text-[var(--wl-text)] font-mono font-semibold block mt-1">
                        {selectedAgreement.templateVersion || "v1.0-NEP2020"}
                      </span>
                    </div>
                    <div>
                      <span className="text-[var(--wl-text-muted)] block text-[10px] uppercase font-semibold">Created Date</span>
                      <span className="text-[var(--wl-text)] block mt-1">
                        {new Date(selectedAgreement.createdAt).toLocaleDateString("en-IN", {
                          year: "numeric",
                          month: "short",
                          day: "numeric",
                        })}
                      </span>
                    </div>
                  </div>

                  {/* Student & Employer Details */}
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
                      <span className="text-[var(--wl-accent-text)] font-bold block mb-1">Student Intern</span>
                      <p className="text-[var(--wl-text)] font-semibold text-sm">{selectedAgreement.studentId?.name || "Student"}</p>
                      <p className="text-[var(--wl-text-muted)] text-[11px] mt-0.5">
                        UID: <span className="text-orange-400 font-mono font-bold">{selectedAgreement.studentId?.uid || "N/A"}</span>
                      </p>
                      <p className="text-[var(--wl-text-muted)] text-[11px]">
                        Reg No: <span className="text-[var(--wl-text)] font-mono">{selectedAgreement.studentId?.universityId || "N/A"}</span>
                      </p>
                      <p className="text-[var(--wl-text-muted)] text-[11px]">
                        Department: <span className="text-[var(--wl-text)]">{selectedAgreement.studentId?.department || "Computer Science"}</span>
                      </p>
                    </div>

                    <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
                      <span className="text-orange-400 font-bold block mb-1">Partner Organization</span>
                      <p className="text-[var(--wl-text)] font-semibold text-sm">
                        {selectedAgreement.employerId?.companyName || selectedAgreement.employerId?.organisationName || selectedAgreement.employerId?.name || "Employer"}
                      </p>
                      <p className="text-[var(--wl-text-muted)] text-[11px] mt-0.5">
                        UID: <span className="text-orange-400 font-mono font-bold">{selectedAgreement.employerId?.uid || "EMP-000001"}</span>
                      </p>
                      <p className="text-[var(--wl-text-muted)] text-[11px]">
                        Contact: <span className="text-[var(--wl-text)]">{selectedAgreement.employerId?.contactEmail || "N/A"}</span>
                      </p>
                    </div>
                  </div>

                  {/* Tripartite Signatures Verification Section */}
                  <div>
                    <h3 className="text-sm font-bold text-[var(--wl-text)] mb-2">Tripartite Digital Signatures Audit</h3>
                    <div className="space-y-2.5">
                      {/* Student Signature */}
                      {(() => {
                        const sSig = selectedAgreement.signatures?.find((s) => s.signerRole === "STUDENT");
                        return (
                          <div className="p-3.5 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[var(--wl-text)]">Student Signature</span>
                                <span className="text-xs text-[var(--wl-text-muted)]">({selectedAgreement.studentId?.name})</span>
                              </div>
                              <span className="text-[11px] text-[var(--wl-text-muted)] block mt-0.5 font-mono">
                                {sSig?.signatureReference || "STUDENT_VERIFIED_SIGNATURE"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {sSig?.status === "SIGNED" ? (
                                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-semibold text-[11px]">
                                  ✓ Signed on {new Date(sSig.signedAt || selectedAgreement.createdAt).toLocaleDateString("en-IN")}
                                </span>
                              ) : (
                                <span className="px-3 py-1 rounded-lg bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] font-semibold text-[11px]">
                                  Pending Student Signature
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Employer Signature */}
                      {(() => {
                        const eSig = selectedAgreement.signatures?.find((s) => s.signerRole === "EMPLOYER_ADMIN");
                        return (
                          <div className="p-3.5 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[var(--wl-text)]">Employer Signature</span>
                                <span className="text-xs text-[var(--wl-text-muted)]">({selectedAgreement.employerId?.name || "Karan Raj"})</span>
                              </div>
                              <span className="text-[11px] text-[var(--wl-text-muted)] block mt-0.5 font-mono">
                                {eSig?.signatureReference || "EMPLOYER_VERIFIED_SIGNATURE"}
                              </span>
                            </div>
                            <div className="flex items-center gap-2">
                              {eSig?.status === "SIGNED" ? (
                                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-semibold text-[11px]">
                                  ✓ Signed on {new Date(eSig.signedAt || selectedAgreement.createdAt).toLocaleDateString("en-IN")}
                                </span>
                              ) : (
                                <span className="px-3 py-1 rounded-lg bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] font-semibold text-[11px]">
                                  Pending Employer Signature
                                </span>
                              )}
                            </div>
                          </div>
                        );
                      })()}

                      {/* Faculty Supervisor Signature */}
                      {(() => {
                        const fSig = selectedAgreement.signatures?.find((s) => s.signerRole === "FACULTY_SUPERVISOR");
                        const isSigned = fSig?.status === "SIGNED";

                        return (
                          <div className="p-3.5 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
                            <div>
                              <div className="flex items-center gap-2">
                                <span className="font-bold text-[var(--wl-text)]">Faculty Supervisor Countersignature</span>
                                <span className="text-xs text-cyan-500 font-semibold">(You — Shreya Rawat)</span>
                              </div>
                              <span className="text-[11px] text-[var(--wl-text-muted)] block mt-0.5">
                                Academic endorsement and validation under university regulations
                              </span>
                            </div>
                            <div>
                              {isSigned ? (
                                <span className="px-3 py-1 rounded-lg bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 font-semibold text-[11px]">
                                  ✓ Signed on {new Date(fSig.signedAt || selectedAgreement.signedAt || Date.now()).toLocaleDateString("en-IN")}
                                </span>
                              ) : (
                                <button
                                  type="button"
                                  onClick={async () => {
                                    await handleSignAgreement(selectedAgreement._id);
                                    setSelectedAgreement(null);
                                  }}
                                  className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-teal-600 hover:from-cyan-500 hover:to-teal-500 text-white font-bold rounded-xl shadow-lg transition-all text-xs flex items-center gap-1.5"
                                >
                                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                                  </svg>
                                  Digitally Countersign Agreement
                                </button>
                              )}
                            </div>
                          </div>
                        );
                      })()}
                    </div>
                  </div>
                </div>

                <div className="mt-6 pt-4 border-t border-[var(--wl-border)] flex justify-end">
                  <button
                    type="button"
                    onClick={() => setSelectedAgreement(null)}
                    className="px-4 py-2 bg-[var(--wl-surface-alt)] hover:bg-[var(--wl-surface-alt)] text-[var(--wl-text-secondary)] text-xs font-semibold rounded-xl transition"
                  >
                    Close
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ── SECTION: Credit Approvals ─────────────────────────────────────── */}
      {activeSection === "credits" && (
        <div id="credits" className="p-6 rounded-2xl bg-[var(--wl-surface)] border border-[var(--wl-border)]">
          <SectionHeader
            title="NEP Academic Credit Approvals"
            subtitle="Review and endorse students' academic credit claims based on verified work hours"
            count={creditApprovals.length}
          />
          {loading ? (
            <div className="py-8 text-center text-[var(--wl-text-muted)] text-xs">
              <div className="w-6 h-6 border-2 border-emerald-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading credit approvals…
            </div>
          ) : creditApprovals.length === 0 ? (
            <EmptyState
              title="No credit approval requests pending."
              sub="Students submit credit claims after completing the required verified work hours. They will appear here for your endorsement."
            />
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3">Credit Scheme</th>
                    <th className="py-3 px-3">Credits</th>
                    <th className="py-3 px-3">Verified Hours</th>
                    <th className="py-3 px-3">Employer</th>
                    <th className="py-3 px-3">Status</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262e38]">
                  {creditApprovals.map((ca) => (
                    <tr key={ca._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-3 px-3 font-semibold text-[var(--wl-text)]">
                        {ca.studentId?.name || "Student"}
                        <span className="block text-[11px] text-[var(--wl-text-muted)] font-normal">
                          {ca.studentId?.email || ""}
                        </span>
                      </td>
                      <td className="py-3 px-3 text-[var(--wl-text-secondary)] max-w-[180px]">
                        {ca.creditMappingId?.name || "NEP Credit Scheme"}
                      </td>
                      <td className="py-3 px-3 font-bold text-emerald-500">
                        {ca.credits} cr
                      </td>
                      <td className="py-3 px-3 font-mono text-emerald-500">
                        {ca.verifiedHours !== undefined ? `${ca.verifiedHours} hrs` : "—"}
                      </td>
                      <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                        {ca.agreementId?.employerId?.companyName ||
                          ca.agreementId?.employerId?.name ||
                          "—"}
                      </td>
                      <td className="py-3 px-3">
                        <StatusBadge status={ca.status} />
                      </td>
                      <td className="py-3 px-3 text-right">
                        {ca.status === "PENDING" ? (
                          <div className="flex gap-2 justify-end">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCreditDecision(ca._id, "APPROVED");
                              }}
                              className="px-3 py-1 bg-emerald-700 hover:bg-emerald-600 text-white font-bold rounded-lg transition-colors cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCreditDecision(ca._id, "REJECTED");
                              }}
                              className="px-3 py-1 bg-rose-800 hover:bg-rose-700 text-[var(--wl-text)] font-bold rounded-lg transition-colors cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        ) : (
                          <span className={`text-[11px] font-semibold ${ca.status === "APPROVED" ? "text-emerald-500" : "text-rose-500"}`}>
                            {ca.status === "APPROVED" ? "Endorsed ✓" : "Rejected"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* ── SECTION: Final Evaluations ────────────────────────────────────── */}
      {activeSection === "evaluations" && (
        <div id="evaluations" className="p-6 rounded-2xl bg-[var(--wl-surface)] border border-[var(--wl-border)]">
          <SectionHeader
            title="Final Evaluations"
            subtitle="Performance evaluations submitted by industry supervisors for your supervised students"
            count={evaluations.length}
          />
          {loading ? (
            <div className="py-8 text-center text-[var(--wl-text-muted)] text-xs">
              <div className="w-6 h-6 border-2 border-purple-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
              Loading evaluations…
            </div>
          ) : evaluations.length === 0 ? (
            <EmptyState
              title="No evaluations available yet."
              sub="Evaluations submitted by industry supervisors for your supervised students will appear here once placements are underway."
            />
          ) : (
            <div className="space-y-4">
              {evaluations.map((ev) => {
                const scoreColor =
                  ev.score >= 75 ? "text-emerald-500" :
                  ev.score >= 50 ? "text-amber-500"   : "text-rose-500";
                return (
                  <div
                    key={ev._id}
                    className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-5 border-[var(--wl-border)] transition-colors"
                  >
                    <div className="flex flex-col sm:flex-row justify-between items-start gap-3">
                      {/* Student info */}
                      <div>
                        <div className="font-bold text-[var(--wl-text)] text-sm">
                          {ev.studentId?.name || "Student"}
                        </div>
                        <div className="text-[11px] text-[var(--wl-text-muted)] mt-0.5">
                          Reg. No.: {ev.studentId?.universityId || ev.studentId?.uid || ev.studentId?.studentId || "—"}
                        </div>
                        <div className="text-[11px] text-[var(--wl-text-muted)] mt-0.5">
                          Evaluator:{" "}
                          <span className="text-[var(--wl-text-secondary)]">
                            {ev.evaluatorId?.name || "Supervisor"} ({ev.evaluatorId?.role || "—"})
                          </span>
                        </div>
                      </div>

                      {/* Score + Status */}
                      <div className="flex items-center gap-4 shrink-0">
                        <div className="text-center">
                          <div className={`text-3xl font-extrabold ${scoreColor}`}>{ev.score}</div>
                          <div className="text-[10px] text-[var(--wl-text-subtle)]">/ 100</div>
                        </div>
                        <StatusBadge status={ev.status} />
                      </div>
                    </div>

                    {/* Rubric */}
                    {ev.rubricId?.name && (
                      <div className="mt-3 text-[11px] text-[var(--wl-text-muted)]">
                        Rubric:{" "}
                        <span className="text-[var(--wl-text-secondary)]">{ev.rubricId.name}</span>
                      </div>
                    )}

                    {/* Remarks */}
                    {ev.remarks && (
                      <div className="mt-3 bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-lg px-4 py-2.5 text-xs text-[var(--wl-text-secondary)] italic">
                        &ldquo;{ev.remarks}&rdquo;
                      </div>
                    )}

                    {/* Rubric criteria breakdown if available */}
                    {ev.rubricId?.criteria?.length > 0 && (
                      <div className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-2">
                        {ev.rubricId.criteria.map((c) => (
                          <div key={c.name} className="bg-[var(--wl-surface)] rounded-lg p-2.5 text-[10px]">
                            <div className="text-[var(--wl-text-muted)] font-semibold truncate">{c.name}</div>
                            <div className="text-[var(--wl-text-secondary)] font-mono mt-0.5">Max: {c.maxScore}</div>
                          </div>
                        ))}
                      </div>
                    )}

                    <div className="mt-3 text-[10px] text-[var(--wl-text-subtle)]">
                      Submitted:{" "}
                      {ev.createdAt
                        ? new Date(ev.createdAt).toLocaleDateString("en-IN", {
                            day: "numeric", month: "short", year: "numeric",
                          })
                        : "—"}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

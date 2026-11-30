"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import { useCurrentUser } from "../../lib/useCurrentUser";
import api from "../../lib/api";
import CertificateManagement from "../components/CertificateManagement";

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

export default function CoordinatorDashboard() {
  const user = useCurrentUser();
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot, getHashServerSnapshot);
  const activeSection = hash.startsWith("#") ? hash.slice(1) : "";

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
      window.history.pushState(null, "", `/coordinator${targetHash}`);
    }
    window.dispatchEvent(new Event("p15_nav"));
    window.dispatchEvent(new Event("hashchange"));
    const el = document.getElementById(sectionId || "dashboard");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const [dashStats, setDashStats] = useState({
    totalStudents: 0,
    totalEmployers: 0,
    totalOpportunities: 0,
    activePlacements: 0,
    pendingAgreements: 0,
    pendingCreditApprovals: 0,
    complianceRate: "100%"
  });

  const [opportunities, setOpportunities] = useState([]);
  const [placements, setPlacements] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [report, setReport] = useState(null);
  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState("");
  const [assigningId, setAssigningId] = useState(null);
  const [selectedFaculty, setSelectedFaculty] = useState("");
  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function loadCoordinatorData() {
      try {
        const [statsRes, oppsRes, placementsRes, facultyRes, reportRes] = await Promise.all([
          api.get("/api/dashboard/stats").catch(() => null),
          api.get("/api/opportunities", { limit: 15 }).catch(() => ({ opportunities: [] })),
          api.get("/api/institutional/placements").catch(() => ({ placements: [] })),
          api.get("/api/institutional/faculty").catch(() => ({ faculty: [] })),
          api.get("/api/institutional/reports").catch(() => null)
        ]);

        if (isMounted) {
          if (statsRes?.stats) setDashStats(statsRes.stats);
          if (oppsRes?.opportunities) setOpportunities(oppsRes.opportunities);
          if (placementsRes?.placements) setPlacements(placementsRes.placements);
          if (facultyRes?.faculty) setFacultyList(facultyRes.faculty);
          if (reportRes?.report) setReport(reportRes.report);
        }
      } catch (err) {
        console.error("Coordinator data load failed:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadCoordinatorData();
    return () => {
      isMounted = false;
    };
  }, [refreshIndex]);

  const handleAssignSupervisor = async (agreementId) => {
    if (!selectedFaculty) {
      alert("Please select a faculty supervisor from the dropdown.");
      return;
    }
    try {
      setActionMessage("Assigning faculty supervisor...");
      await api.patch(`/api/institutional/agreements/${agreementId}/assign-supervisor`, {
        facultySupervisorId: selectedFaculty
      });
      setActionMessage("Faculty supervisor assigned successfully!");
      setAssigningId(null);
      setSelectedFaculty("");
      setRefreshIndex((prev) => prev + 1);
      setTimeout(() => setActionMessage(""), 4000);
    } catch (err) {
      console.error("Assignment failed:", err);
      setActionMessage(`Error: ${err.message || "Failed to assign supervisor."}`);
    }
  };

  return (
    <div className="space-y-6 text-[var(--wl-text)]">
      {/* Welcome Banner */}
      <div
        id="dashboard"
        className={`p-6 rounded-2xl bg-[var(--wl-surface)] border shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 scroll-mt-20 transition-all ${
          activeSection === "" || activeSection === "dashboard"
            ? "border-orange-500/30 ring-1 ring-orange-500/20"
            : "border-[var(--wl-border)]"
        }`}
      >
        <div>
          <span className="text-xs uppercase font-bold text-amber-500 tracking-wider">
            Internship Coordination Office
          </span>
          <h1 className="text-2xl font-extrabold text-[var(--wl-text)] mt-1">
            {user?.name || "Internship Coordinator"}
          </h1>
          <p className="text-xs text-[var(--wl-text-muted)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Department Operations & Employer Partnerships</span>
            <span>|</span>
            <span>UID: <span className="text-amber-500 font-mono font-bold">{user?.uid || "COORD-000001"}</span></span>
          </p>
        </div>
        <div className="px-3.5 py-2 rounded-xl bg-amber-500/15 border border-amber-500/30 text-amber-500 text-xs font-semibold flex items-center gap-2">
          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
          Placement Coordination: ACTIVE
        </div>
      </div>

      {actionMessage && (
        <div className={`p-3 rounded-xl text-xs font-semibold ${actionMessage.startsWith("Error") ? "bg-rose-500/15 border border-rose-500/30 text-rose-500" : "bg-emerald-500/15 border border-emerald-500/30 text-emerald-500"}`}>
          {actionMessage}
        </div>
      )}

      {/* Overview Cards (Interactive Jump Links) */}
      <div className="grid grid-cols-1 sm:grid-cols-4 gap-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("placements")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("placements");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Total Students</span>
          <p className="text-2xl font-bold text-[var(--wl-text)] mt-1">
            {dashStats.totalStudents ?? (loading ? "..." : 0)}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Registered student cohort</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("supervisors")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("supervisors");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Faculty Supervisors</span>
          <p className="text-2xl font-bold text-emerald-500 mt-1">
            {facultyList.length ?? (loading ? "..." : 0)}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Assigned academic mentors</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("placements")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("placements");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Active Placements</span>
          <p className="text-2xl font-bold text-orange-400 mt-1">
            {dashStats.activePlacements ?? 0}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Executed tripartite contracts</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("agreements")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("agreements");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Pending Signatures / MOUs</span>
          <p className="text-2xl font-bold text-cyan-500 mt-1">
            {dashStats.pendingAgreements ?? 0}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Contracts awaiting sign-off</span>
        </div>
      </div>

      {/* SECTION 1: Placements Overview */}
      <div
        id="placements"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "placements"
            ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--wl-text)]">Student Placements & Contract Overview</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">Monitor active industrial placements, verified work hours, and NEP credit status</p>
          </div>
          <span className="text-xs font-mono text-[var(--wl-text-muted)]">{placements.length} Records</span>
        </div>

        {loading ? (
          <div className="py-8 text-center text-[var(--wl-text-muted)] text-xs">Loading placements...</div>
        ) : placements.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
            No student placements recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3">Student</th>
                  <th className="py-3 px-3">Employer</th>
                  <th className="py-3 px-3">Role / Opportunity</th>
                  <th className="py-3 px-3">Faculty Supervisor</th>
                  <th className="py-3 px-3">Verified Hours</th>
                  <th className="py-3 px-3">Credits</th>
                  <th className="py-3 px-3">Contract Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262e38]">
                {placements.map((p) => (
                  <tr key={p._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                    <td className="py-3 px-3">
                      <span className="font-semibold text-[var(--wl-text)] block">{p.studentId?.name || "Student"}</span>
                      <span className="text-[10px] text-[var(--wl-text-muted)]">{p.studentId?.email}</span>
                    </td>
                    <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                      {p.employerId?.organisationName || p.employerId?.companyName || p.employerId?.name || "Partner"}
                    </td>
                    <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                      {p.offerId?.opportunityId?.title || "Internship Placement"}
                    </td>
                    <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                      {p.facultySupervisorId?.name || <span className="text-rose-500">Unassigned</span>}
                    </td>
                    <td className="py-3 px-3 font-mono text-cyan-500">
                      {p.verifiedHours ?? 0} hrs
                    </td>
                    <td className="py-3 px-3 font-semibold text-emerald-500">
                      {p.approvedCredits > 0 ? `${p.approvedCredits} Cr` : "Pending"}
                    </td>
                    <td className="py-3 px-3">
                      <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${p.status === "EXECUTED" ? "bg-emerald-500/15 border border-emerald-500/30 text-emerald-500" : "bg-amber-500/15 border border-amber-500/30 text-amber-500"}`}>
                        {p.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* SECTION 2: Assign & Manage Faculty Supervisors */}
      <div
        id="supervisors"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "supervisors"
            ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--wl-text)]">Faculty Supervisor Allocation & Workload</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">Review faculty workload and assign academic supervisors to placement agreements</p>
          </div>
          <span className="text-xs font-mono text-[var(--wl-text-muted)]">{facultyList.length} Faculty Members</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-6">
          {facultyList.map((fac) => (
            <div key={fac._id} className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] flex flex-col justify-between">
              <div>
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-[var(--wl-text)] text-sm">{fac.name}</span>
                  <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wl-surface-alt)] text-[var(--wl-text-secondary)]">{fac.department || "Faculty"}</span>
                </div>
                <span className="text-xs text-[var(--wl-text-muted)] mt-0.5 block">{fac.email}</span>
              </div>
              <div className="mt-3 pt-3 border-t border-[var(--wl-border)] flex items-center justify-between text-xs text-[var(--wl-text-secondary)]">
                <span>Supervised Students: <strong className="text-[var(--wl-text)]">{fac.studentCount}</strong></span>
                <span>Active Agreements: <strong className="text-emerald-500">{fac.activePlacements}</strong></span>
                <span>Pending Signatures: <strong className="text-amber-500">{fac.pendingSignatures}</strong></span>
              </div>
            </div>
          ))}
        </div>

        {/* Supervisor Assignment Action Area */}
        <div className="mt-4 p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
          <h3 className="text-xs font-bold text-[var(--wl-text-secondary)] uppercase tracking-wider mb-2">Assign Academic Supervisor to Placement</h3>
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] text-[11px]">
                  <th className="py-2 px-3">Student Placement</th>
                  <th className="py-2 px-3">Current Supervisor</th>
                  <th className="py-2 px-3">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262e38]">
                {placements.map((p) => (
                  <tr key={p._id}>
                    <td className="py-2.5 px-3">
                      <span className="font-semibold text-[var(--wl-text)]">{p.studentId?.name}</span> ({p.employerId?.organisationName || "Partner"})
                    </td>
                    <td className="py-2.5 px-3 text-[var(--wl-text-secondary)]">
                      {p.facultySupervisorId?.name || <span className="text-rose-500 font-semibold">Unassigned</span>}
                    </td>
                    <td className="py-2.5 px-3">
                      {assigningId === p._id ? (
                        <div className="flex items-center gap-2">
                          <select
                            value={selectedFaculty}
                            onChange={(e) => setSelectedFaculty(e.target.value)}
                            className="bg-[var(--wl-surface)] border border-[var(--wl-border)] text-[var(--wl-text)] rounded px-2 py-1 text-xs"
                          >
                            <option value="">Select Faculty...</option>
                            {facultyList.map((f) => (
                              <option key={f._id} value={f._id}>
                                {f.name} ({f.department || "Faculty"})
                              </option>
                            ))}
                          </select>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleAssignSupervisor(p._id);
                            }}
                            className="px-2.5 py-1 bg-amber-500 hover:bg-amber-600 text-black font-semibold rounded text-xs cursor-pointer"
                          >
                            Confirm
                          </button>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              setAssigningId(null);
                              setSelectedFaculty("");
                            }}
                            className="px-2 py-1 bg-[var(--wl-surface-alt)] hover:bg-[var(--wl-surface-alt)] text-[var(--wl-text-secondary)] rounded text-xs cursor-pointer"
                          >
                            Cancel
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            setAssigningId(p._id);
                            setSelectedFaculty(p.facultySupervisorId?._id || "");
                          }}
                          className="px-2.5 py-1 bg-[var(--wl-surface-alt)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-amber-500 rounded text-xs font-semibold cursor-pointer"
                        >
                          {p.facultySupervisorId ? "Change Supervisor" : "Assign Supervisor"}
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      </div>

      {/* SECTION 3: Agreements & MOUs */}
      <div
        id="agreements"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "agreements"
            ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--wl-text)]">Tripartite Agreements & Digital Signatures</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">Formal agreements between Student, Employer, and University Faculty Supervisor</p>
          </div>
          <span className="text-xs font-mono text-[var(--wl-text-muted)]">{dashStats.activePlacements} Executed</span>
        </div>

        <div className="space-y-3">
          {placements.map((agr) => (
            <div key={agr._id} className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] flex flex-col sm:flex-row justify-between items-start sm:items-center gap-3">
              <div>
                <span className="font-semibold text-[var(--wl-text)] text-sm">{agr.studentId?.name} ↔ {agr.employerId?.organisationName || agr.employerId?.companyName || "Employer"}</span>
                <span className="text-xs text-[var(--wl-text-muted)] block mt-0.5">Template: {agr.templateVersion || "v1.0-NEP2020"} | Supervisor: {agr.facultySupervisorId?.name || "Pending"}</span>
              </div>
              <div className="flex items-center gap-3">
                <div className="flex items-center gap-1.5 text-[11px]">
                  {agr.signatures?.map((sig) => (
                    <span
                      key={sig._id}
                      className={`px-2 py-0.5 rounded text-[10px] font-bold ${sig.status === "SIGNED" ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30" : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)]"}`}
                      title={`${sig.signerRole}: ${sig.status}`}
                    >
                      {sig.signerRole === "STUDENT" ? "Student ✓" : sig.signerRole === "EMPLOYER_ADMIN" ? "Employer ✓" : "Faculty ✓"}
                    </span>
                  ))}
                </div>
                <span className={`px-2.5 py-1 rounded text-xs font-bold ${agr.status === "EXECUTED" ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30" : "bg-amber-500/15 text-amber-500 border border-amber-500/30"}`}>
                  {agr.status}
                </span>
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* SECTION 4: Department Reports & Accreditation */}
      <div
        id="reports"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "reports"
            ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <h2 className="text-base font-bold text-[var(--wl-text)] mb-1">Accreditation & NEP 2020 Compliance Reports</h2>
        <p className="text-xs text-[var(--wl-text-muted)] mb-4">Official institutional progress metrics, credit transfers, and audit statistics</p>

        {report ? (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-4 gap-4 text-xs">
              <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                <span className="text-[var(--wl-text-muted)] block mb-1">Total Verified Student Hours</span>
                <span className="text-xl font-bold text-cyan-500">{report.totalVerifiedHours} hrs</span>
              </div>
              <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                <span className="text-[var(--wl-text-muted)] block mb-1">Total Credits Awarded</span>
                <span className="text-xl font-bold text-emerald-500">{report.approvedCredits} Credits</span>
              </div>
              <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                <span className="text-[var(--wl-text-muted)] block mb-1">Active Executed Placements</span>
                <span className="text-xl font-bold text-orange-400">{report.executedAgreements}</span>
              </div>
              <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                <span className="text-[var(--wl-text-muted)] block mb-1">Evaluations Average Score</span>
                <span className="text-xl font-bold text-purple-500">{report.averagePerformanceScore} / 100</span>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
              <h3 className="text-xs font-bold text-[var(--wl-text-secondary)] uppercase tracking-wider mb-2">NEP Credit Distribution Across Tiers</h3>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-[var(--wl-surface)] border border-[var(--wl-border)]">
                  <span className="text-[var(--wl-text-muted)] block text-[11px]">Tier 1 (60h / 2 Cr)</span>
                  <span className="text-base font-bold text-[var(--wl-text)] mt-1 block">{report.tierDistribution?.tier2Cr ?? 0} Awards</span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--wl-surface)] border border-[var(--wl-border)]">
                  <span className="text-[var(--wl-text-muted)] block text-[11px]">Tier 2 (120h / 4 Cr)</span>
                  <span className="text-base font-bold text-[var(--wl-text)] mt-1 block">{report.tierDistribution?.tier4Cr ?? 0} Awards</span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--wl-surface)] border border-[var(--wl-border)]">
                  <span className="text-[var(--wl-text-muted)] block text-[11px]">Tier 3 (240h / 8 Cr)</span>
                  <span className="text-base font-bold text-[var(--wl-text)] mt-1 block">{report.tierDistribution?.tier8Cr ?? 0} Awards</span>
                </div>
                <div className="p-3 rounded-lg bg-[var(--wl-surface)] border border-[var(--wl-border)]">
                  <span className="text-[var(--wl-text-muted)] block text-[11px]">Tier 4 (360h / 12 Cr)</span>
                  <span className="text-base font-bold text-[var(--wl-text)] mt-1 block">{report.tierDistribution?.tier12Cr ?? 0} Awards</span>
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="py-6 text-center text-[var(--wl-text-muted)] text-xs">Loading report...</div>
        )}
      </div>

      {/* SECTION 5: Opportunities Oversight */}
      <div id="opportunities-oversight" className="p-6 rounded-2xl bg-[var(--wl-surface)] border border-[var(--wl-border)]">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--wl-text)]">Active Industry Opportunities Oversight</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">Institutional review of employer postings and student openings</p>
          </div>
          <span className="text-xs font-mono text-[var(--wl-text-muted)]">{opportunities.length} Displayed</span>
        </div>

        {opportunities.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
            No active industry opportunities recorded yet.
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3">Title</th>
                  <th className="py-3 px-3">Employer</th>
                  <th className="py-3 px-3">Program</th>
                  <th className="py-3 px-3">Location</th>
                  <th className="py-3 px-3">Stipend</th>
                  <th className="py-3 px-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262e38]">
                {opportunities.map((opp) => (
                  <tr key={opp._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                    <td className="py-3 px-3 font-semibold text-[var(--wl-text)]">{opp.title}</td>
                    <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                      {opp.employerId?.companyName || opp.employerId?.name || "Partner"}
                    </td>
                    <td className="py-3 px-3">
                      <span className="px-2 py-0.5 rounded text-[10px] font-semibold bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text-secondary)]">
                        {opp.type}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[var(--wl-text-muted)]">
                      {typeof opp.location === "object" ? opp.location?.city : opp.location || "Remote"}
                    </td>
                    <td className="py-3 px-3 text-emerald-500 font-medium">
                      {opp.stipend?.amount > 0 ? `₹${opp.stipend.amount}/mo` : "Unpaid"}
                    </td>
                    <td className="py-3 px-3">
                      <span className="text-[10px] font-bold text-emerald-500 uppercase">
                        {opp.status}
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* #certificates: Certificate Management Section */}
      <CertificateManagement
        role="INTERNSHIP_COORDINATOR"
        user={user}
        activeSection={activeSection}
        onActionMessage={setActionMessage}
      />
    </div>
  );
}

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

export default function AdminDashboard() {
  const user = useCurrentUser();
  const role = user?.role || "ADMIN";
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
      window.history.pushState(null, "", `/admin${targetHash}`);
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

  // Data states
  const [usersList, setUsersList] = useState([]);
  const [userRoleFilter, setUserRoleFilter] = useState("");
  const [userSearch, setUserSearch] = useState("");
  const [placements, setPlacements] = useState([]);
  const [facultyList, setFacultyList] = useState([]);
  const [analytics, setAnalytics] = useState([]);
  const [auditLogs, setAuditLogs] = useState([]);
  const [report, setReport] = useState(null);
  const [pendingCredits, setPendingCredits] = useState([]);
  const [settings, setSettings] = useState({
    academicYear: "2026-2027",
    currentTerm: "Semester 6 (Industrial Placement)",
    allowStudentSelfRegistration: true,
    autoAssignFacultySupervisors: false
  });

  // Access Requests state (Admin role-based approval system)
  const [accessRequests, setAccessRequests] = useState({
    counts: { pendingEmployers: 0, pendingStaff: 0, totalPending: 0 },
    employerRequests: [],
    staffRequests: []
  });
  const [requestTab, setRequestTab] = useState("employer");
  const [requestStatusFilter, setRequestStatusFilter] = useState("PENDING");
  const [isProcessingRequest, setIsProcessingRequest] = useState(false);

  const [loading, setLoading] = useState(true);
  const [actionMessage, setActionMessage] = useState("");
  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      try {
        const [
          statsRes,
          usersRes,
          placementsRes,
          facultyRes,
          analyticsRes,
          auditsRes,
          reportRes,
          creditsRes,
          settingsRes,
          accessReqsRes
        ] = await Promise.all([
          api.get("/api/dashboard/stats").catch(() => null),
          api.get("/api/institutional/users").catch(() => ({ users: [] })),
          api.get("/api/institutional/placements").catch(() => ({ placements: [] })),
          api.get("/api/institutional/faculty").catch(() => ({ faculty: [] })),
          api.get("/api/institutional/analytics").catch(() => ({ analytics: [] })),
          role === "ADMIN" || role === "DEAN"
            ? api.get("/api/institutional/audits", { limit: 25 }).catch(() => ({ audits: [] }))
            : Promise.resolve({ audits: [] }),
          api.get("/api/institutional/reports").catch(() => null),
          api.get("/api/credits/pending").catch(() => ({ approvals: [] })),
          api.get("/api/institutional/settings").catch(() => null),
          role === "ADMIN"
            ? api.get("/api/admin/access-requests").catch(() => ({ counts: {}, employerRequests: [], staffRequests: [] }))
            : Promise.resolve({ counts: {}, employerRequests: [], staffRequests: [] })
        ]);

        if (isMounted) {
          if (statsRes?.stats) setDashStats(statsRes.stats);
          if (usersRes?.users) setUsersList(usersRes.users);
          if (placementsRes?.placements) setPlacements(placementsRes.placements);
          if (facultyRes?.faculty) setFacultyList(facultyRes.faculty);
          if (analyticsRes?.analytics) setAnalytics(analyticsRes.analytics);
          if (auditsRes?.audits) setAuditLogs(auditsRes.audits);
          if (reportRes?.report) setReport(reportRes.report);
          if (creditsRes?.approvals) setPendingCredits(creditsRes.approvals);
          if (settingsRes?.settings) setSettings(settingsRes.settings);
          if (accessReqsRes) setAccessRequests(accessReqsRes);
        }
      } catch (err) {
        console.error("Admin dashboard data load error:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [role, refreshIndex]);

  // Toggle user active status (Admin only)
  const handleToggleUserStatus = async (userId, currentStatus) => {
    try {
      setActionMessage("Updating user status...");
      await api.patch(`/api/institutional/users/${userId}/status`, {
        isActive: !currentStatus
      });
      setActionMessage(`User status successfully updated to ${!currentStatus ? "Active" : "Inactive"}.`);
      setRefreshIndex((prev) => prev + 1);
      setTimeout(() => setActionMessage(""), 4000);
    } catch (err) {
      console.error("Toggle status error:", err);
      setActionMessage(`Error: ${err.message || "Failed to update user status."}`);
    }
  };

  // Credit Decision Handler (for HOD / Admin)
  const handleCreditDecision = async (creditId, decision) => {
    let remarks = "";
    if (decision === "REJECTED") {
      remarks = window.prompt("Please provide the mandatory rejection reason / feedback for the student:");
      if (!remarks || !remarks.trim()) {
        alert("A non-empty rejection reason is required.");
        return;
      }
    } else {
      remarks = "Endorsed and approved by institutional governance.";
    }

    try {
      setActionMessage(`Processing credit ${decision.toLowerCase()}...`);
      await api.patch(`/api/credits/${creditId}/decision`, {
        decision,
        remarks: remarks.trim()
      });
      setActionMessage(`Credit endorsement ${decision.toLowerCase()} successfully!`);
      setRefreshIndex((prev) => prev + 1);
      setTimeout(() => setActionMessage(""), 4000);
    } catch (err) {
      console.error("Credit decision error:", err);
      setActionMessage(`Error: ${err.message || "Failed to process decision."}`);
    }
  };

  // Save platform settings (Admin only)
  const handleSaveSettings = async (e) => {
    e.preventDefault();
    try {
      setActionMessage("Saving institutional settings...");
      await api.patch("/api/institutional/settings", settings);
      setActionMessage("Platform settings saved successfully!");
      setTimeout(() => setActionMessage(""), 4000);
    } catch (err) {
      console.error("Save settings error:", err);
      setActionMessage(`Error: ${err.message || "Failed to save settings."}`);
    }
  };

  // Access Requests Approval & Rejection Handlers (Admin only)
  const handleApproveAccessRequest = async (requestId, recipientEmail) => {
    if (!window.confirm(`Approve access request and dispatch invitation link to ${recipientEmail}?`)) {
      return;
    }
    try {
      setIsProcessingRequest(true);
      setActionMessage("Approving access request and dispatching invitation...");
      const res = await api.patch(`/api/admin/access-requests/${requestId}/approve`);
      setActionMessage(res.message || `Access request approved! Invitation sent to ${recipientEmail}.`);
      setRefreshIndex((prev) => prev + 1);
      setTimeout(() => setActionMessage(""), 5000);
    } catch (err) {
      console.error("Approve request error:", err);
      setActionMessage(`Error: ${err.message || "Failed to approve access request."}`);
    } finally {
      setIsProcessingRequest(false);
    }
  };

  const handleRejectAccessRequest = async (requestId, recipientEmail) => {
    const reason = window.prompt(`Please provide the mandatory rejection reason for ${recipientEmail}:`);
    if (reason === null) return;
    if (!reason || reason.trim().length < 3) {
      alert("A rejection reason (at least 3 characters) is required.");
      return;
    }
    try {
      setIsProcessingRequest(true);
      setActionMessage("Rejecting access request...");
      await api.patch(`/api/admin/access-requests/${requestId}/reject`, {
        rejectionReason: reason.trim()
      });
      setActionMessage(`Access request for ${recipientEmail} has been rejected.`);
      setRefreshIndex((prev) => prev + 1);
      setTimeout(() => setActionMessage(""), 5000);
    } catch (err) {
      console.error("Reject request error:", err);
      setActionMessage(`Error: ${err.message || "Failed to reject access request."}`);
    } finally {
      setIsProcessingRequest(false);
    }
  };

  // Filtered users for directory
  const filteredUsers = usersList.filter((u) => {
    const matchesRole = !userRoleFilter || u.role === userRoleFilter;
    const matchesSearch =
      !userSearch ||
      u.name?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.email?.toLowerCase().includes(userSearch.toLowerCase()) ||
      u.universityId?.toLowerCase().includes(userSearch.toLowerCase());
    return matchesRole && matchesSearch;
  });

  return (
    <div className="space-y-6 text-[var(--wl-text)]">
      {/* Dynamic Welcome Banner tailored to Role */}
      <div
        id="dashboard"
        className={`p-6 rounded-2xl bg-[var(--wl-surface)] border shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 scroll-mt-20 transition-all ${
          activeSection === "" || activeSection === "dashboard"
            ? "border-orange-500/30 ring-1 ring-orange-500/20"
            : "border-[var(--wl-border)]"
        }`}
      >
        <div>
          <span className={`text-xs uppercase font-bold tracking-wider ${role === "HOD" ? "text-purple-500" : role === "DEAN" ? "text-cyan-500" : "text-rose-500"}`}>
            {role === "HOD"
              ? `Department Head Office: ${user?.department || "Academic Department"}`
              : role === "DEAN"
              ? "Academic Affairs & Dean's Executive Suite"
              : "Institutional Administration & Governance Suite"}
          </span>
          <h1 className="text-2xl font-extrabold text-[var(--wl-text)] mt-1">
            {user?.name || "Administrator"}
          </h1>
          <p className="text-xs text-[var(--wl-text-muted)] mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
            <span>Role: <span className="text-[var(--wl-text-secondary)] font-mono">{role}</span></span>
            <span>|</span>
            <span>UID: <span className="text-amber-500 font-mono font-bold">{user?.uid || (role === "HOD" ? "HOD-000001" : role === "DEAN" ? "DEA-000001" : "ADM-000001")}</span></span>
            <span>|</span>
            <span>Department: <span className="text-[var(--wl-text-secondary)]">{user?.department || "Central Administration"}</span></span>
          </p>
        </div>
        <div className={`px-3.5 py-2 rounded-xl border text-xs font-semibold flex items-center gap-2 ${role === "HOD" ? "bg-purple-500/15 border-purple-500/30 text-purple-500" : role === "DEAN" ? "bg-cyan-500/15 border-cyan-500/30 text-cyan-500" : "bg-rose-500/15 border-rose-500/30 text-rose-500"}`}>
          <span className={`w-2 h-2 rounded-full animate-pulse ${role === "HOD" ? "bg-purple-400" : role === "DEAN" ? "bg-cyan-400" : "bg-rose-400"}`}></span>
          {role === "HOD" ? "Department Oversight: ACTIVE" : role === "DEAN" ? "Executive Governance: ACTIVE" : "System Control: ACTIVE"}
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
          onClick={() => navigateToSection(role === "ADMIN" ? "users" : (role === "HOD" ? "placements" : "analytics"))}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection(role === "ADMIN" ? "users" : (role === "HOD" ? "placements" : "analytics"));
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">
            {role === "HOD" ? "Department Students" : "Registered Students"}
          </span>
          <p className="text-2xl font-bold text-[var(--wl-text)] mt-1">
            {dashStats.totalStudents ?? (loading ? "..." : 0)}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">
            {role === "HOD" ? `Enrolled in ${user?.department}` : "Total student cohort"}
          </span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection(role === "ADMIN" ? "users" : (role === "HOD" ? "placements" : "analytics"))}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection(role === "ADMIN" ? "users" : (role === "HOD" ? "placements" : "analytics"));
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Industry Partners</span>
          <p className="text-2xl font-bold text-emerald-500 mt-1">
            {dashStats.totalEmployers ?? (loading ? "..." : 0)}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Verified employer partners</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection(role === "DEAN" ? "reports" : "placements")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection(role === "DEAN" ? "reports" : "placements");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">
            {role === "HOD" ? "Department Placements" : "Active Placements"}
          </span>
          <p className="text-2xl font-bold text-orange-400 mt-1">
            {dashStats.activePlacements ?? 0}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Executed tripartite contracts</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection(role === "ADMIN" ? "access-requests" : (role === "HOD" ? "credits" : "compliance"))}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection(role === "ADMIN" ? "access-requests" : (role === "HOD" ? "credits" : "compliance"));
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">
            {role === "ADMIN" ? "Access Requests" : (role === "HOD" ? "Pending Approvals" : "Institutional Compliance")}
          </span>
          <p className="text-2xl font-bold text-amber-500 mt-1">
            {role === "ADMIN" ? (accessRequests.counts.totalPending ?? 0) : (role === "HOD" ? dashStats.pendingCreditApprovals ?? 0 : dashStats.complianceRate ?? "100%")}
          </p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">
            {role === "ADMIN" ? "Awaiting admin authorization" : (role === "HOD" ? "Awaiting academic endorsement" : "NEP 2020 regulatory compliance")}
          </span>
        </div>
      </div>

      {/* ─── ROLE: ADMIN SECTIONS ─── */}
      {role === "ADMIN" && (
        <>
          {/* #access-requests: Access Requests & Account Approvals */}
          <div
            id="access-requests"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "access-requests"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-base font-bold text-[var(--wl-text)]">Access Requests &amp; Account Approvals</h2>
                  {accessRequests.counts.totalPending > 0 && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-amber-500/20 text-amber-500 border border-amber-500/30 animate-pulse">
                      {accessRequests.counts.totalPending} Pending
                    </span>
                  )}
                </div>
                <p className="text-xs text-[var(--wl-text-muted)]">
                  Review applicant details, verify organizations, and issue single-use activation invitations
                </p>
              </div>

              {/* Controls */}
              <div className="flex flex-wrap items-center gap-2">
                <div className="flex bg-[var(--wl-recessed)] p-0.5 rounded-lg border border-[var(--wl-border)] text-xs">
                  <button
                    type="button"
                    onClick={() => setRequestTab("employer")}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      requestTab === "employer"
                        ? "bg-emerald-600/30 text-emerald-500 border border-emerald-500/40"
                        : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
                    }`}
                  >
                    Employer Requests ({accessRequests.counts.pendingEmployers || 0})
                  </button>
                  <button
                    type="button"
                    onClick={() => setRequestTab("staff")}
                    className={`px-3 py-1 rounded-md font-semibold transition ${
                      requestTab === "staff"
                        ? "bg-purple-600/30 text-purple-500 border border-purple-500/40"
                        : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
                    }`}
                  >
                    Staff Requests ({accessRequests.counts.pendingStaff || 0})
                  </button>
                </div>

                <select
                  value={requestStatusFilter}
                  onChange={(e) => setRequestStatusFilter(e.target.value)}
                  className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] rounded px-2.5 py-1 text-xs"
                >
                  <option value="PENDING">Pending Only</option>
                  <option value="ALL">All Requests</option>
                  <option value="APPROVED">Approved</option>
                  <option value="REJECTED">Rejected</option>
                </select>
              </div>
            </div>

            {/* TAB: EMPLOYER REQUESTS */}
            {requestTab === "employer" && (
              <div className="overflow-x-auto">
                {(() => {
                  const filtered = (accessRequests.employerRequests || []).filter((r) => {
                    if (requestStatusFilter === "ALL") return true;
                    return r.status === requestStatusFilter;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="p-8 text-center text-xs text-[var(--wl-text-muted)] border border-dashed border-[var(--wl-border)] rounded-xl">
                        No employer access requests found matching the selected filter ({requestStatusFilter}).
                      </div>
                    );
                  }

                  return (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                          <th className="py-2.5 px-3">Company Name</th>
                          <th className="py-2.5 px-3">Contact Person</th>
                          <th className="py-2.5 px-3">Official Email / Phone</th>
                          <th className="py-2.5 px-3">Description / Details</th>
                          <th className="py-2.5 px-3">Submitted</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#262e38]">
                        {filtered.map((req) => (
                          <tr key={req._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                            <td className="py-2.5 px-3 font-semibold text-[var(--wl-text)]">
                              {req.companyName}
                              {req.website && (
                                <a
                                  href={req.website}
                                  target="_blank"
                                  rel="noreferrer"
                                  className="block text-[10px] text-teal-500 hover:underline truncate max-w-xs"
                                >
                                  {req.website}
                                </a>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--wl-text-secondary)]">{req.contactPersonName}</td>
                            <td className="py-2.5 px-3">
                              <span className="font-mono text-[var(--wl-text-secondary)] block text-[11px]">{req.officialEmail}</span>
                              <span className="text-[var(--wl-text-muted)] text-[10px]">{req.phone}</span>
                            </td>
                            <td className="py-2.5 px-3 text-[var(--wl-text-muted)] text-[11px] max-w-xs truncate">
                              {req.description || req.verificationDetails || "—"}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--wl-text-muted)] font-mono text-[10px]">
                              {new Date(req.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  req.status === "APPROVED"
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                    : req.status === "REJECTED"
                                    ? "bg-rose-500/15 text-rose-500 border border-rose-500/30"
                                    : "bg-amber-500/15 text-amber-500 border border-amber-500/30 animate-pulse"
                                }`}
                              >
                                {req.status}
                              </span>
                              {req.rejectionReason && (
                                <span className="block text-[10px] text-rose-500 mt-0.5 max-w-[150px] truncate" title={req.rejectionReason}>
                                  Reason: {req.rejectionReason}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {req.status === "PENDING" ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isProcessingRequest}
                                    onClick={() => handleApproveAccessRequest(req._id, req.officialEmail)}
                                    className="px-2.5 py-1 rounded text-[10px] font-bold bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer transition shadow-sm"
                                  >
                                    Approve &amp; Invite
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isProcessingRequest}
                                    onClick={() => handleRejectAccessRequest(req._id, req.officialEmail)}
                                    className="px-2 py-1 rounded text-[10px] font-semibold bg-[var(--wl-surface-alt)] hover:bg-rose-500/15 hover:text-rose-500 text-[var(--wl-text-secondary)] border border-[var(--wl-border)] cursor-pointer transition"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-[var(--wl-text-subtle)] font-mono">
                                  {req.reviewedBy?.name ? `Reviewed by ${req.reviewedBy.name}` : "Processed"}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  );
                })()}
              </div>
            )}

            {/* TAB: STAFF REQUESTS */}
            {requestTab === "staff" && (
              <div className="overflow-x-auto">
                {(() => {
                  const filtered = (accessRequests.staffRequests || []).filter((r) => {
                    if (requestStatusFilter === "ALL") return true;
                    return r.status === requestStatusFilter;
                  });

                  if (filtered.length === 0) {
                    return (
                      <div className="p-8 text-center text-xs text-[var(--wl-text-muted)] border border-dashed border-[var(--wl-border)] rounded-xl">
                        No staff access requests found matching the selected filter ({requestStatusFilter}).
                      </div>
                    );
                  }

                  return (
                    <table className="w-full text-left text-xs border-collapse">
                      <thead>
                        <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                          <th className="py-2.5 px-3">Applicant Name</th>
                          <th className="py-2.5 px-3">Institutional Email</th>
                          <th className="py-2.5 px-3">Requested Role</th>
                          <th className="py-2.5 px-3">Department / ID</th>
                          <th className="py-2.5 px-3">Reason / Context</th>
                          <th className="py-2.5 px-3">Submitted</th>
                          <th className="py-2.5 px-3">Status</th>
                          <th className="py-2.5 px-3 text-right">Actions</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#262e38]">
                        {filtered.map((req) => (
                          <tr key={req._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                            <td className="py-2.5 px-3 font-semibold text-[var(--wl-text)]">{req.fullName}</td>
                            <td className="py-2.5 px-3 text-[var(--wl-text-secondary)] font-mono text-[11px]">{req.institutionalEmail}</td>
                            <td className="py-2.5 px-3">
                              <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-purple-500/15 text-purple-500 border border-purple-500/30">
                                {req.requestedRole === "FACULTY_SUPERVISOR" ? "Faculty Supervisor" : "Industry Supervisor"}
                              </span>
                            </td>
                            <td className="py-2.5 px-3 text-[var(--wl-text-muted)]">
                              <span>{req.department}</span>
                              {req.employeeId && (
                                <span className="block text-[10px] text-[var(--wl-text-subtle)] font-mono">ID: {req.employeeId}</span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--wl-text-muted)] text-[11px] max-w-xs truncate">
                              {req.reason || "—"}
                            </td>
                            <td className="py-2.5 px-3 text-[var(--wl-text-muted)] font-mono text-[10px]">
                              {new Date(req.createdAt).toLocaleDateString()}
                            </td>
                            <td className="py-2.5 px-3">
                              <span
                                className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                                  req.status === "APPROVED"
                                    ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                                    : req.status === "REJECTED"
                                    ? "bg-rose-500/15 text-rose-500 border border-rose-500/30"
                                    : "bg-amber-500/15 text-amber-500 border border-amber-500/30 animate-pulse"
                                }`}
                              >
                                {req.status}
                              </span>
                              {req.rejectionReason && (
                                <span className="block text-[10px] text-rose-500 mt-0.5 max-w-[150px] truncate" title={req.rejectionReason}>
                                  Reason: {req.rejectionReason}
                                </span>
                              )}
                            </td>
                            <td className="py-2.5 px-3 text-right">
                              {req.status === "PENDING" ? (
                                <div className="flex items-center justify-end gap-1.5">
                                  <button
                                    type="button"
                                    disabled={isProcessingRequest}
                                    onClick={() => handleApproveAccessRequest(req._id, req.institutionalEmail)}
                                    className="px-2.5 py-1 rounded text-[10px] font-bold bg-emerald-700 hover:bg-emerald-600 text-white cursor-pointer transition shadow-sm"
                                  >
                                    Approve &amp; Invite
                                  </button>
                                  <button
                                    type="button"
                                    disabled={isProcessingRequest}
                                    onClick={() => handleRejectAccessRequest(req._id, req.institutionalEmail)}
                                    className="px-2 py-1 rounded text-[10px] font-semibold bg-[var(--wl-surface-alt)] hover:bg-rose-500/15 hover:text-rose-500 text-[var(--wl-text-secondary)] border border-[var(--wl-border)] cursor-pointer transition"
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span className="text-[10px] text-[var(--wl-text-subtle)] font-mono">
                                  {req.reviewedBy?.name ? `Reviewed by ${req.reviewedBy.name}` : "Processed"}
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  );
                })()}
              </div>
            )}
          </div>
          {/* #users: User Directory */}
          <div
            id="users"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "users"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--wl-text)]">User Directory & Account Governance</h2>
                <p className="text-xs text-[var(--wl-text-muted)]">Manage internal university accounts and external employer boundaries</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  placeholder="Search user..."
                  value={userSearch}
                  onChange={(e) => setUserSearch(e.target.value)}
                  className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] rounded px-2.5 py-1 text-xs"
                />
                <select
                  value={userRoleFilter}
                  onChange={(e) => setUserRoleFilter(e.target.value)}
                  className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] rounded px-2 py-1 text-xs"
                >
                  <option value="">All Roles</option>
                  <option value="STUDENT">Student</option>
                  <option value="EMPLOYER_ADMIN">Employer Admin</option>
                  <option value="INDUSTRY_SUPERVISOR">Industry Supervisor</option>
                  <option value="FACULTY_SUPERVISOR">Faculty Supervisor</option>
                  <option value="INTERNSHIP_COORDINATOR">Coordinator</option>
                  <option value="HOD">HOD</option>
                  <option value="DEAN">Dean</option>
                  <option value="ADMIN">Admin</option>
                </select>
                <span className="text-xs font-mono text-[var(--wl-text-muted)]">{filteredUsers.length} Users</span>
              </div>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Name</th>
                    <th className="py-2.5 px-3">Email</th>
                    <th className="py-2.5 px-3">Role</th>
                    <th className="py-2.5 px-3">Department / Org</th>
                    <th className="py-2.5 px-3">Status</th>
                    <th className="py-2.5 px-3">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262e38]">
                  {filteredUsers.map((u) => (
                    <tr key={u._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-[var(--wl-text)]">{u.name}</td>
                      <td className="py-2.5 px-3 text-[var(--wl-text-secondary)] font-mono text-[11px]">{u.email}</td>
                      <td className="py-2.5 px-3">
                        <span className="px-2 py-0.5 rounded text-[10px] font-bold bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text-secondary)]">
                          {u.role}
                        </span>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--wl-text-muted)]">{u.department || "—"}</td>
                      <td className="py-2.5 px-3">
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold ${u.isActive !== false ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30" : "bg-rose-500/15 text-rose-500 border border-rose-500/30"}`}>
                          {u.isActive !== false ? "Active" : "Inactive"}
                        </span>
                      </td>
                      <td className="py-2.5 px-3">
                        {u._id !== user?._id && (
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              handleToggleUserStatus(u._id, u.isActive !== false);
                            }}
                            className="px-2 py-1 rounded text-[10px] font-semibold bg-[var(--wl-surface-alt)] hover:bg-[var(--wl-surface-alt)] text-[var(--wl-text-secondary)] border border-[var(--wl-border)] cursor-pointer"
                          >
                            {u.isActive !== false ? "Deactivate" : "Activate"}
                          </button>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* #audits: System Audit Logs */}
          <div
            id="audits"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "audits"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--wl-text)]">System Audit & Compliance Logs</h2>
                <p className="text-xs text-[var(--wl-text-muted)]">Immutable audit trail of credit endorsements, supervisor assignments, and contract executions</p>
              </div>
              <span className="text-xs font-mono text-[var(--wl-text-muted)]">{auditLogs.length} Recent Logs</span>
            </div>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Timestamp</th>
                    <th className="py-2.5 px-3">Actor</th>
                    <th className="py-2.5 px-3">Action</th>
                    <th className="py-2.5 px-3">Entity</th>
                    <th className="py-2.5 px-3">Details</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262e38]">
                  {auditLogs.map((log) => (
                    <tr key={log._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-2.5 px-3 text-[var(--wl-text-muted)] font-mono text-[10px]">
                        {new Date(log.createdAt).toLocaleString()}
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[var(--wl-text)] block">{log.actorId?.name || "System"}</span>
                        <span className="text-[10px] text-[var(--wl-text-muted)]">{log.actorId?.role}</span>
                      </td>
                      <td className="py-2.5 px-3">
                        <span className="font-mono text-[11px] text-orange-400 font-semibold">{log.action}</span>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--wl-text-secondary)] font-mono text-[11px]">
                        {log.entityType}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--wl-text-muted)] text-[11px] max-w-xs truncate">
                        {log.details ? JSON.stringify(log.details) : "—"}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* #settings: Platform Settings */}
          <div
            id="settings"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "settings"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <h2 className="text-base font-bold text-[var(--wl-text)] mb-1">Academic Calendar & System Policies</h2>
            <p className="text-xs text-[var(--wl-text-muted)] mb-4">Configure institutional parameters, term windows, and NEP 2020 rules</p>

            <form onSubmit={handleSaveSettings} className="space-y-4 max-w-xl text-xs">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="text-[var(--wl-text-muted)] block mb-1">Academic Year</label>
                  <input
                    type="text"
                    value={settings.academicYear || ""}
                    onChange={(e) => setSettings({ ...settings, academicYear: e.target.value })}
                    className="w-full bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] rounded px-3 py-2 text-xs"
                  />
                </div>
                <div>
                  <label className="text-[var(--wl-text-muted)] block mb-1">Current Placement Term</label>
                  <input
                    type="text"
                    value={settings.currentTerm || ""}
                    onChange={(e) => setSettings({ ...settings, currentTerm: e.target.value })}
                    className="w-full bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] rounded px-3 py-2 text-xs"
                  />
                </div>
              </div>

              <div className="space-y-2 pt-2">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.allowStudentSelfRegistration || false}
                    onChange={(e) => setSettings({ ...settings, allowStudentSelfRegistration: e.target.checked })}
                    className="rounded bg-[var(--wl-recessed)] border-[var(--wl-border)] text-rose-500"
                  />
                  <span className="text-[var(--wl-text-secondary)]">Allow Student Self-Registration via Institutional Email</span>
                </label>
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.autoAssignFacultySupervisors || false}
                    onChange={(e) => setSettings({ ...settings, autoAssignFacultySupervisors: e.target.checked })}
                    className="rounded bg-[var(--wl-recessed)] border-[var(--wl-border)] text-rose-500"
                  />
                  <span className="text-[var(--wl-text-secondary)]">Enable Automated Faculty Supervisor Balancing</span>
                </label>
              </div>

              <button
                type="submit"
                className="px-4 py-2 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded text-xs cursor-pointer"
              >
                Save Institutional Settings
              </button>
            </form>
          </div>
        </>
      )}

      {/* ─── ROLE: HOD SECTIONS ─── */}
      {role === "HOD" && (
        <>
          {/* #credits: Department Academic Credit Endorsements */}
          <div
            id="credits"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "credits"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--wl-text)]">Department NEP Academic Credit Approvals</h2>
                <p className="text-xs text-[var(--wl-text-muted)]">Review student credit claims based on verified work hours in {user?.department}</p>
              </div>
              <span className="text-xs font-mono text-[var(--wl-text-muted)]">{pendingCredits.length} Pending</span>
            </div>

            {pendingCredits.length === 0 ? (
              <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
                No credit approval requests currently pending for {user?.department}.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full text-left text-xs border-collapse">
                  <thead>
                    <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                      <th className="py-2.5 px-3">Student</th>
                      <th className="py-2.5 px-3">Scheme Tier</th>
                      <th className="py-2.5 px-3">Verified Hours</th>
                      <th className="py-2.5 px-3">Credits</th>
                      <th className="py-2.5 px-3">Remarks</th>
                      <th className="py-2.5 px-3">Action</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-[#262e38]">
                    {pendingCredits.map((c) => (
                      <tr key={c._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                        <td className="py-2.5 px-3">
                          <span className="font-semibold text-[var(--wl-text)] block">{c.studentId?.name}</span>
                          <span className="text-[10px] text-[var(--wl-text-muted)]">{c.studentId?.email}</span>
                        </td>
                        <td className="py-2.5 px-3 text-[var(--wl-text-secondary)]">
                          {c.creditMappingId?.name || "NEP Apprenticeship Tier"}
                        </td>
                        <td className="py-2.5 px-3 font-mono text-cyan-500">
                          {c.verifiedHours ?? "—"} hrs
                        </td>
                        <td className="py-2.5 px-3 font-bold text-emerald-500">
                          {c.credits} Credits
                        </td>
                        <td className="py-2.5 px-3 text-[var(--wl-text-muted)] text-[11px]">
                          {c.remarks || "—"}
                        </td>
                        <td className="py-2.5 px-3">
                          <div className="flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCreditDecision(c._id, "APPROVED");
                              }}
                              className="px-2.5 py-1 bg-emerald-600 hover:bg-emerald-700 text-white font-semibold rounded text-xs cursor-pointer"
                            >
                              Approve
                            </button>
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleCreditDecision(c._id, "REJECTED");
                              }}
                              className="px-2.5 py-1 bg-rose-600 hover:bg-rose-700 text-white font-semibold rounded text-xs cursor-pointer"
                            >
                              Reject
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>

          {/* #faculty: Faculty Workload */}
          <div
            id="faculty"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "faculty"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
              <div>
                <h2 className="text-base font-bold text-[var(--wl-text)]">Department Faculty Mentors & Supervisory Load</h2>
                <p className="text-xs text-[var(--wl-text-muted)]">Faculty members guiding students in {user?.department}</p>
              </div>
              <span className="text-xs font-mono text-[var(--wl-text-muted)]">{facultyList.length} Faculty</span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {facultyList.map((fac) => (
                <div key={fac._id} className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
                  <div className="flex items-center justify-between">
                    <span className="font-semibold text-[var(--wl-text)] text-sm">{fac.name}</span>
                    <span className="text-[10px] px-2 py-0.5 rounded bg-[var(--wl-surface-alt)] text-[var(--wl-text-secondary)] font-mono">{fac.universityId}</span>
                  </div>
                  <span className="text-xs text-[var(--wl-text-muted)] mt-0.5 block">{fac.email}</span>
                  <div className="mt-3 pt-3 border-t border-[var(--wl-border)] flex items-center justify-between text-xs text-[var(--wl-text-secondary)]">
                    <span>Mentored Students: <strong className="text-[var(--wl-text)]">{fac.studentCount}</strong></span>
                    <span>Active Contracts: <strong className="text-emerald-500">{fac.activePlacements}</strong></span>
                    <span>Pending Sign-offs: <strong className="text-amber-500">{fac.pendingSignatures}</strong></span>
                  </div>
                </div>
              ))}
            </div>
          </div>

          {/* #compliance: NEP Compliance */}
          <div
            id="compliance"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "compliance"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <h2 className="text-base font-bold text-[var(--wl-text)] mb-1">Department NEP 2020 Compliance Status</h2>
            <p className="text-xs text-[var(--wl-text-muted)] mb-4">Evaluation and credit transfer progress for {user?.department}</p>
            {report && (
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                  <span className="text-[var(--wl-text-muted)] block mb-1">Total Verified Student Hours</span>
                  <span className="text-xl font-bold text-cyan-500">{report.totalVerifiedHours} hrs</span>
                </div>
                <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                  <span className="text-[var(--wl-text-muted)] block mb-1">Academic Credits Awarded</span>
                  <span className="text-xl font-bold text-emerald-500">{report.approvedCredits} Cr</span>
                </div>
                <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                  <span className="text-[var(--wl-text-muted)] block mb-1">Accreditation Status</span>
                  <span className="text-xl font-bold text-[var(--wl-text)]">{report.complianceStatus}</span>
                </div>
              </div>
            )}
          </div>
        </>
      )}

      {/* ─── ROLE: DEAN SECTIONS ─── */}
      {role === "DEAN" && (
        <>
          {/* #analytics: Institutional Analytics */}
          <div
            id="analytics"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "analytics"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <h2 className="text-base font-bold text-[var(--wl-text)] mb-1">Institutional Departmental Performance Analytics</h2>
            <p className="text-xs text-[var(--wl-text-muted)] mb-4">Cross-department comparison of placement rates, verified hours, and credit transfers</p>

            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Department</th>
                    <th className="py-2.5 px-3">Total Students</th>
                    <th className="py-2.5 px-3">Placed Students</th>
                    <th className="py-2.5 px-3">Placement Rate</th>
                    <th className="py-2.5 px-3">Verified Hours</th>
                    <th className="py-2.5 px-3">Credits Awarded</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262e38]">
                  {analytics.map((d) => (
                    <tr key={d.department} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-2.5 px-3 font-semibold text-[var(--wl-text)]">{d.department}</td>
                      <td className="py-2.5 px-3 text-[var(--wl-text-secondary)] font-mono">{d.totalStudents}</td>
                      <td className="py-2.5 px-3 text-orange-400 font-mono">{d.placedStudents}</td>
                      <td className="py-2.5 px-3 font-bold text-emerald-500">{d.placementRate}</td>
                      <td className="py-2.5 px-3 font-mono text-cyan-500">{d.verifiedHours} hrs</td>
                      <td className="py-2.5 px-3 font-bold text-purple-500">{d.creditsAwarded} Cr</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* #reports: Accreditation Reports */}
          <div
            id="reports"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "reports"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <h2 className="text-base font-bold text-[var(--wl-text)] mb-1">Accreditation Export & Institutional Summary</h2>
            <p className="text-xs text-[var(--wl-text-muted)] mb-4">Official metrics for NAAC, NIRF, and NEP 2020 Accreditation Portals</p>

            {report && (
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
                    <span className="text-[var(--wl-text-muted)] block mb-1">Executed Agreements</span>
                    <span className="text-xl font-bold text-orange-400">{report.executedAgreements}</span>
                  </div>
                  <div className="bg-[var(--wl-recessed)] p-4 rounded-xl border border-[var(--wl-border)]">
                    <span className="text-[var(--wl-text-muted)] block mb-1">Avg Industry Evaluation</span>
                    <span className="text-xl font-bold text-purple-500">{report.averagePerformanceScore} / 100</span>
                  </div>
                </div>

                <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
                  <h3 className="text-xs font-bold text-[var(--wl-text-secondary)] uppercase tracking-wider mb-2">NEP Credit Distribution</h3>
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
            )}
          </div>

          {/* #compliance: Academic Office */}
          <div
            id="compliance"
            className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
              activeSection === "compliance"
                ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
                : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
            }`}
          >
            <h2 className="text-base font-bold text-[var(--wl-text)] mb-1">Academic Office & Regulatory Governance</h2>
            <p className="text-xs text-[var(--wl-text-muted)] mb-4">Dean-level oversight of university apprenticeship policy and curricular integration</p>
            <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-xs space-y-2">
              <div className="flex items-center justify-between">
                <span className="text-[var(--wl-text-secondary)]">NEP 2020 Curricular Alignment:</span>
                <span className="text-emerald-500 font-bold">100% Fully Compliant</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--wl-text-secondary)]">Tripartite Contract Authorization:</span>
                <span className="text-cyan-500 font-bold">Active & Enforced</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-[var(--wl-text-secondary)]">Academic Bank of Credits (ABC) Transfer:</span>
                <span className="text-purple-500 font-bold">Authorized</span>
              </div>
            </div>
          </div>
        </>
      )}

      {/* #placements: Shared Placements Section (for ADMIN and HOD) */}
      {(role === "ADMIN" || role === "HOD") && (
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
              <h2 className="text-base font-bold text-[var(--wl-text)]">
                {role === "HOD" ? "Department Placements & Tripartite Contracts" : "Institutional Placements & Contracts"}
              </h2>
              <p className="text-xs text-[var(--wl-text-muted)]">
                {role === "HOD" ? `Placed students belonging to ${user?.department}` : "System-wide placement tracking and contracts"}
              </p>
            </div>
            <span className="text-xs font-mono text-[var(--wl-text-muted)]">{placements.length} Placements</span>
          </div>

          {placements.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
              No placement records available.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-2.5 px-3">Student</th>
                    <th className="py-2.5 px-3">Employer</th>
                    <th className="py-2.5 px-3">Faculty Mentor</th>
                    <th className="py-2.5 px-3">Verified Hours</th>
                    <th className="py-2.5 px-3">Credits</th>
                    <th className="py-2.5 px-3">Signatures</th>
                    <th className="py-2.5 px-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#262e38]">
                  {placements.map((p) => (
                    <tr key={p._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-2.5 px-3">
                        <span className="font-semibold text-[var(--wl-text)] block">{p.studentId?.name}</span>
                        <span className="text-[10px] text-[var(--wl-text-muted)]">{p.studentId?.email}</span>
                      </td>
                      <td className="py-2.5 px-3 text-[var(--wl-text-secondary)]">
                        {p.employerId?.organisationName || p.employerId?.companyName || "Partner"}
                      </td>
                      <td className="py-2.5 px-3 text-[var(--wl-text-secondary)]">
                        {p.facultySupervisorId?.name || <span className="text-rose-500 font-semibold">Unassigned</span>}
                      </td>
                      <td className="py-2.5 px-3 font-mono text-cyan-500">
                        {p.verifiedHours ?? 0} hrs
                      </td>
                      <td className="py-2.5 px-3 font-semibold text-emerald-500">
                        {p.approvedCredits > 0 ? `${p.approvedCredits} Cr` : "Pending"}
                      </td>
                      <td className="py-2.5 px-3">
                        <div className="flex items-center gap-1 text-[10px]">
                          {p.signatures?.map((sig) => (
                            <span
                              key={sig._id}
                              className={`px-1.5 py-0.5 rounded font-bold ${sig.status === "SIGNED" ? "bg-emerald-500/15 text-emerald-500" : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-subtle)]"}`}
                            >
                              {sig.signerRole === "STUDENT" ? "Stu" : sig.signerRole === "EMPLOYER_ADMIN" ? "Emp" : "Fac"}
                            </span>
                          ))}
                        </div>
                      </td>
                      <td className="py-2.5 px-3">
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
      )}

      {/* #certificates: Certificate Management Section */}
      <CertificateManagement
        role={role}
        user={user}
        activeSection={activeSection}
        onActionMessage={setActionMessage}
      />
    </div>
  );
}

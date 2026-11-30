"use client";

import React, { useState, useEffect } from "react";
import api from "../../lib/api";

export default function CertificateManagement({
  role = "ADMIN",
  user = null,
  activeSection = "",
  onActionMessage = () => {}
}) {
  const isAuthorizedToIssue = role === "ADMIN" || role === "INTERNSHIP_COORDINATOR";

  const [activeTab, setActiveTab] = useState("eligible"); // "eligible" | "issued" | "checklist"
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalIssued: 0,
    eligibleCount: 0,
    issuedThisMonth: 0,
    pendingCount: 0
  });

  const [eligibilityRecords, setEligibilityRecords] = useState([]);
  const [issuedCertificates, setIssuedCertificates] = useState([]);

  // Filters & Search
  const [searchQuery, setSearchQuery] = useState("");
  const [deptFilter, setDeptFilter] = useState("");

  // Issue Modal state
  const [issueModalRecord, setIssueModalRecord] = useState(null);
  const [signatoryName, setSignatoryName] = useState("");
  const [signatoryDesignation, setSignatoryDesignation] = useState("");
  const [isSubmittingIssue, setIsSubmittingIssue] = useState(false);

  // Preview Modal state
  const [previewModal, setPreviewModal] = useState(null);
  const [refreshIndex, setRefreshIndex] = useState(0);

  useEffect(() => {
    let isMounted = true;
    async function loadData() {
      setLoading(true);
      try {
        const [statsRes, eligRes, certsRes] = await Promise.all([
          api.get("/api/certificates/stats").catch(() => null),
          api.get("/api/certificates/eligibility").catch(() => ({ records: [] })),
          api.get("/api/certificates/all").catch(() => ({ certificates: [] }))
        ]);

        if (isMounted) {
          if (statsRes?.stats) setStats(statsRes.stats);
          if (eligRes?.records) setEligibilityRecords(eligRes.records);
          if (certsRes?.certificates) setIssuedCertificates(certsRes.certificates);
        }
      } catch (err) {
        console.error("Certificate data load error:", err);
        if (isMounted) {
          onActionMessage(`Error: ${err.message || "Failed to load certificates data"}`);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    loadData();
    return () => {
      isMounted = false;
    };
  }, [role, refreshIndex, onActionMessage]);

  const handleOpenIssueModal = (record) => {
    setIssueModalRecord(record);
    setSignatoryName(user?.name || "Institutional Placement Directorate");
    setSignatoryDesignation(
      role === "ADMIN" ? "System Administrator" : "Internship Coordinator"
    );
  };

  const handleConfirmIssue = async (e) => {
    e.preventDefault();
    if (!issueModalRecord) return;

    setIsSubmittingIssue(true);
    try {
      const res = await api.post("/api/certificates/issue", {
        agreementId: issueModalRecord.agreementId,
        signatoryName: signatoryName.trim(),
        signatoryDesignation: signatoryDesignation.trim()
      });

      onActionMessage(
        `Certificate ${res.certificate?.certificateNumber} successfully issued for ${issueModalRecord.student?.name}!`
      );
      setIssueModalRecord(null);
      setRefreshIndex((prev) => prev + 1);
    } catch (err) {
      console.error("Issue certificate error:", err);
      onActionMessage(`Error: ${err.message || "Failed to issue certificate"}`);
    } finally {
      setIsSubmittingIssue(false);
    }
  };

  const handleDownloadPdf = async (certificateNumber) => {
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const res = await fetch(`${apiUrl}/api/certificates/${certificateNumber}/download`, {
        headers: { Authorization: `Bearer ${token}` }
      });

      if (!res.ok) throw new Error("Could not download certificate PDF.");

      const blob = await res.blob();
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement("a");
      a.href = url;
      a.download = `WorkLedger-Certificate-${certificateNumber}.pdf`;
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error("Download error:", err);
      alert(err.message || "Failed to download PDF certificate.");
    }
  };

  // Filter lists based on search & department
  const filterRecord = (item) => {
    const q = searchQuery.toLowerCase().trim();
    const d = deptFilter.trim();

    const name = (item.student?.name || item.metadata?.studentName || "").toLowerCase();
    const reg = (item.student?.registrationNumber || item.metadata?.registrationNumber || "").toLowerCase();
    const emp = (item.employer?.name || item.metadata?.employerName || "").toLowerCase();
    const title = (item.opportunity?.title || item.metadata?.internshipTitle || "").toLowerCase();
    const certNum = (item.certificateNumber || item.checklist?.certificateNumber || "").toLowerCase();
    const dept = (item.student?.department || item.metadata?.department || "");

    const matchesQuery = !q || name.includes(q) || reg.includes(q) || emp.includes(q) || title.includes(q) || certNum.includes(q);
    const matchesDept = !d || dept === d;

    return matchesQuery && matchesDept;
  };

  const eligibleList = eligibilityRecords.filter((r) => r.isEligible).filter(filterRecord);
  const inProgressList = eligibilityRecords.filter((r) => !r.isEligible && !r.checklist?.alreadyIssued).filter(filterRecord);
  const issuedList = issuedCertificates.filter(filterRecord);

  // Departments list for filter
  const departments = Array.from(
    new Set(
      [
        ...eligibilityRecords.map((r) => r.student?.department),
        ...issuedCertificates.map((c) => c.metadata?.department)
      ].filter(Boolean)
    )
  );

  return (
    <div
      id="certificates"
      className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
        activeSection === "certificates"
          ? "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg"
          : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
      }`}
    >
      {/* Section Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-6">
        <div>
          <span className="text-[10px] uppercase font-bold tracking-widest text-teal-500 block mb-1">
            CREDENTIAL ISSUANCE &amp; ACCREDITATION
          </span>
          <h2 className="text-xl font-extrabold text-[var(--wl-text)]">
            Certificate Management Suite
          </h2>
          <p className="text-xs text-[var(--wl-text-muted)] mt-0.5">
            Audit eligibility, issue tamper-evident completion certificates, and verify credentials
          </p>
        </div>

        <button
          type="button"
          onClick={() => setRefreshIndex((prev) => prev + 1)}
          disabled={loading}
          className="px-3.5 py-2 rounded-xl bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-xs font-semibold text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition flex items-center gap-2 self-start sm:self-auto"
        >
          <svg className={`w-3.5 h-3.5 ${loading ? "animate-spin text-teal-500" : ""}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
          </svg>
          Refresh Ledger
        </button>
      </div>

      {/* 4 KPI Metrics */}
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-3 mb-6">
        <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wl-text-muted)] block">Total Issued</span>
          <p className="text-2xl font-black text-[var(--wl-accent-text)] mt-1">{stats.totalIssued}</p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-0.5 block">Officially authenticated</span>
        </div>

        <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wl-text-muted)] block">Eligible for Issuance</span>
          <p className="text-2xl font-black text-teal-500 mt-1">{stats.eligibleCount}</p>
          <span className="text-[10px] text-teal-500/80 mt-0.5 block">Ready for signature</span>
        </div>

        <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wl-text-muted)] block">Issued This Month</span>
          <p className="text-2xl font-black text-emerald-500 mt-1">{stats.issuedThisMonth}</p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-0.5 block">Current cycle</span>
        </div>

        <div className="p-4 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)]">
          <span className="text-[10px] font-bold uppercase tracking-wider text-[var(--wl-text-muted)] block">In Progress</span>
          <p className="text-2xl font-black text-orange-400 mt-1">{stats.pendingCount}</p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-0.5 block">Awaiting completion</span>
        </div>
      </div>

      {/* Tabs & Search Filter Header */}
      <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3 pb-4 border-b border-[var(--wl-border)]">
        {/* Tab Buttons */}
        <div className="flex items-center gap-1 bg-[var(--wl-recessed)] p-1 rounded-xl border border-[var(--wl-border)] self-start">
          <button
            type="button"
            onClick={() => setActiveTab("eligible")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === "eligible"
                ? "bg-[#FF7900] text-white shadow"
                : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
            }`}
          >
            <span>Eligible for Issuance</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/25">
              {eligibleList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("issued")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === "issued"
                ? "bg-[#FF7900] text-white shadow"
                : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
            }`}
          >
            <span>Issued Registry</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/25">
              {issuedList.length}
            </span>
          </button>

          <button
            type="button"
            onClick={() => setActiveTab("checklist")}
            className={`px-3.5 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
              activeTab === "checklist"
                ? "bg-[#FF7900] text-white shadow"
                : "text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
            }`}
          >
            <span>In-Progress Checklist</span>
            <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-black/25">
              {inProgressList.length}
            </span>
          </button>
        </div>

        {/* Search & Department Filters */}
        <div className="flex flex-wrap items-center gap-2">
          <div className="relative">
            <input
              type="text"
              placeholder="Search student, reg, org..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="px-3 py-1.5 pl-8 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] text-xs placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-teal-500/30 w-52 sm:w-60"
            />
            <svg className="w-3.5 h-3.5 text-[var(--wl-text-subtle)] absolute left-2.5 top-2.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
          </div>

          {departments.length > 0 && (
            <select
              value={deptFilter}
              onChange={(e) => setDeptFilter(e.target.value)}
              className="px-3 py-1.5 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] text-xs focus:outline-none focus:border-teal-500/30"
            >
              <option value="">All Departments</option>
              {departments.map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
          )}
        </div>
      </div>

      {/* Tab 1: Eligible for Issuance */}
      {activeTab === "eligible" && (
        <div className="mt-4">
          {eligibleList.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
              <div className="w-10 h-10 rounded-full bg-[var(--wl-recessed)] flex items-center justify-center mx-auto mb-2 text-teal-500">
                ✓
              </div>
              <p className="font-semibold text-[var(--wl-text)]">No Pending Eligible Students</p>
              <p className="text-[11px] mt-1 text-[var(--wl-text-subtle)]">
                All students meeting completion requirements have already been issued certificates or are currently in progress.
              </p>
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3">Internship &amp; Employer</th>
                    <th className="py-3 px-3">Verified Hours</th>
                    <th className="py-3 px-3">Credits</th>
                    <th className="py-3 px-3">Evaluation</th>
                    <th className="py-3 px-3 text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--wl-border)]">
                  {eligibleList.map((rec) => (
                    <tr key={rec.agreementId} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-3 px-3">
                        <span className="font-bold text-[var(--wl-text)] block">{rec.student?.name}</span>
                        <span className="text-[10px] text-[var(--wl-text-muted)] font-mono">{rec.student?.registrationNumber}</span>
                        <span className="text-[10px] text-[var(--wl-text-subtle)] block">{rec.student?.department}</span>
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-semibold text-teal-500 block">{rec.opportunity?.title}</span>
                        <span className="text-[11px] text-[var(--wl-text-muted)]">{rec.employer?.name}</span>
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-bold text-[var(--wl-text)] font-mono">{rec.checklist?.totalVerifiedHours} hrs</span>
                        <span className="text-[9px] text-emerald-500 block">✓ Validated</span>
                      </td>

                      <td className="py-3 px-3 font-semibold text-orange-400 font-mono">
                        {rec.checklist?.creditsEarned} Credits
                      </td>

                      <td className="py-3 px-3">
                        <span className="font-bold text-[var(--wl-accent-text)]">
                          {rec.checklist?.evaluationScore > 0 ? `${rec.checklist?.evaluationScore}/100` : "Passed"}
                        </span>
                        <span className="text-[9px] text-[var(--wl-text-muted)] block">Final Rubric</span>
                      </td>

                      <td className="py-3 px-3 text-right">
                        <div className="flex items-center justify-end gap-2">
                          <button
                            type="button"
                            onClick={() => setPreviewModal(rec)}
                            className="px-2.5 py-1.5 rounded-lg bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-xs text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition"
                          >
                            Preview
                          </button>

                          {isAuthorizedToIssue ? (
                            <button
                              type="button"
                              onClick={() => handleOpenIssueModal(rec)}
                              className="px-3.5 py-1.5 rounded-lg bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-bold text-xs shadow-md transition"
                            >
                              Issue Certificate
                            </button>
                          ) : (
                            <span className="text-[11px] text-[var(--wl-text-subtle)] italic">Admin/Coord only</span>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 2: Issued Certificates Registry */}
      {activeTab === "issued" && (
        <div className="mt-4">
          {issuedList.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
              No certificates have been issued matching the current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3">Certificate ID</th>
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3">Internship &amp; Employer</th>
                    <th className="py-3 px-3">Hours / Credits</th>
                    <th className="py-3 px-3">Issued On</th>
                    <th className="py-3 px-3 text-right">Download &amp; Verification</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--wl-border)]">
                  {issuedList.map((cert) => {
                    const meta = cert.metadata || {};
                    return (
                      <tr key={cert._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                        <td className="py-3 px-3">
                          <span className="font-mono text-xs font-bold text-[var(--wl-accent-text)] bg-[var(--wl-recessed)] px-2 py-0.5 rounded border border-[var(--wl-border)]">
                            {cert.certificateNumber}
                          </span>
                          <span className="text-[9px] text-emerald-500 block mt-1">● AUTHENTICATED</span>
                        </td>

                        <td className="py-3 px-3">
                          <span className="font-bold text-[var(--wl-text)] block">{meta.studentName || cert.studentId?.name}</span>
                          <span className="text-[10px] text-[var(--wl-text-muted)] font-mono">{meta.registrationNumber || cert.studentId?.universityId}</span>
                          <span className="text-[10px] text-[var(--wl-text-subtle)] block">{meta.department || cert.studentId?.department}</span>
                        </td>

                        <td className="py-3 px-3">
                          <span className="font-semibold text-teal-500 block">{meta.internshipTitle}</span>
                          <span className="text-[11px] text-[var(--wl-text-muted)]">{meta.employerName}</span>
                        </td>

                        <td className="py-3 px-3 font-mono">
                          <span className="text-[var(--wl-text)] block">{meta.totalHoursVerified} hrs</span>
                          <span className="text-orange-400 font-semibold">{meta.creditsEarned} NEP Credits</span>
                        </td>

                        <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                          {new Date(cert.issuedAt || cert.createdAt).toLocaleDateString()}
                          <span className="text-[10px] text-[var(--wl-text-subtle)] block">
                            By {cert.issuedBy?.name || "Institutional Office"}
                          </span>
                        </td>

                        <td className="py-3 px-3 text-right">
                          <div className="flex items-center justify-end gap-2">
                            <button
                              type="button"
                              onClick={() => handleDownloadPdf(cert.certificateNumber)}
                              className="px-3 py-1.5 rounded-lg bg-teal-600 hover:bg-teal-500 text-white font-bold text-xs transition flex items-center gap-1.5 shadow"
                            >
                              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                              </svg>
                              PDF
                            </button>

                            <a
                              href={`/verify-certificate/${cert.certificateNumber}`}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="px-2.5 py-1.5 rounded-lg bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-xs font-semibold text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition"
                            >
                              Verify ↗
                            </a>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Tab 3: In-Progress Checklist */}
      {activeTab === "checklist" && (
        <div className="mt-4">
          {inProgressList.length === 0 ? (
            <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
              No in-progress student records under current filter.
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs border-collapse">
                <thead>
                  <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                    <th className="py-3 px-3">Student</th>
                    <th className="py-3 px-3">Internship</th>
                    <th className="py-3 px-3">Agreement</th>
                    <th className="py-3 px-3">Hours (Min 60)</th>
                    <th className="py-3 px-3">Evaluation</th>
                    <th className="py-3 px-3">Pending Requirement(s)</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[var(--wl-border)]">
                  {inProgressList.map((rec) => (
                    <tr key={rec.agreementId} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-3 px-3">
                        <span className="font-bold text-[var(--wl-text)] block">{rec.student?.name}</span>
                        <span className="text-[10px] text-[var(--wl-text-muted)] font-mono">{rec.student?.registrationNumber}</span>
                      </td>

                      <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                        {rec.opportunity?.title}
                      </td>

                      <td className="py-3 px-3">
                        <span
                          className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                            rec.checklist?.agreementExecuted
                              ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                              : "bg-amber-500/15 text-amber-500 border border-amber-500/30"
                          }`}
                        >
                          {rec.status}
                        </span>
                      </td>

                      <td className="py-3 px-3">
                        <span className={`font-mono font-bold ${rec.checklist?.hoursVerified ? "text-emerald-500" : "text-orange-400"}`}>
                          {rec.checklist?.totalVerifiedHours} / 60 hrs
                        </span>
                        {rec.checklist?.pendingLogsCount > 0 && (
                          <span className="text-[9px] text-amber-500 block">{rec.checklist.pendingLogsCount} unverified logs</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        {rec.checklist?.evaluationCompleted ? (
                          <span className="text-emerald-500 font-semibold">✓ Completed ({rec.checklist.evaluationScore}/100)</span>
                        ) : (
                          <span className="text-rose-500 font-semibold">✗ Missing</span>
                        )}
                      </td>

                      <td className="py-3 px-3">
                        <div className="space-y-1">
                          {rec.reasons?.map((reason, idx) => (
                            <span key={idx} className="inline-block text-[10px] text-rose-500 bg-rose-500/15 border border-rose-500/30 px-2 py-0.5 rounded mr-1 mb-1">
                              {reason}
                            </span>
                          ))}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      )}

      {/* Issue Certificate Confirmation Modal */}
      {issueModalRecord && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setIssueModalRecord(null)}
              className="absolute top-4 right-4 text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
            >
              ✕
            </button>

            <span className="text-[10px] uppercase font-bold tracking-widest text-teal-500 block mb-1">
              OFFICIAL ISSUANCE CONFIRMATION
            </span>
            <h3 className="text-lg font-extrabold text-[var(--wl-text)] mb-2">
              Issue Completion Certificate
            </h3>
            <p className="text-xs text-[var(--wl-text-muted)] mb-4">
              You are about to issue a cryptographically recorded Certificate of Internship Completion. This action permanently locks the record in MongoDB.
            </p>

            <div className="p-3.5 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-xs space-y-1.5 mb-4">
              <p><span className="text-[var(--wl-text-muted)]">Student:</span> <strong className="text-[var(--wl-text)]">{issueModalRecord.student?.name}</strong> ({issueModalRecord.student?.registrationNumber})</p>
              <p><span className="text-[var(--wl-text-muted)]">Department:</span> <strong className="text-[var(--wl-text)]">{issueModalRecord.student?.department}</strong></p>
              <p><span className="text-[var(--wl-text-muted)]">Internship:</span> <strong className="text-teal-500">{issueModalRecord.opportunity?.title}</strong></p>
              <p><span className="text-[var(--wl-text-muted)]">Partner Org:</span> <strong className="text-[var(--wl-text)]">{issueModalRecord.employer?.name}</strong></p>
              <div className="pt-2 border-t border-[var(--wl-border)] flex gap-4 text-[var(--wl-text)] font-mono">
                <span>Verified: <strong className="text-emerald-500">{issueModalRecord.checklist?.totalVerifiedHours} hrs</strong></span>
                <span>Credits: <strong className="text-orange-400">{issueModalRecord.checklist?.creditsEarned} Cr</strong></span>
                <span>Rating: <strong className="text-cyan-500">{issueModalRecord.checklist?.evaluationScore}/100</strong></span>
              </div>
            </div>

            <form onSubmit={handleConfirmIssue} className="space-y-3">
              <div>
                <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1">
                  Institutional Signatory Name
                </label>
                <input
                  type="text"
                  required
                  value={signatoryName}
                  onChange={(e) => setSignatoryName(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] text-xs focus:outline-none focus:border-teal-500/30"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[var(--wl-text-secondary)] mb-1">
                  Signatory Designation
                </label>
                <input
                  type="text"
                  required
                  value={signatoryDesignation}
                  onChange={(e) => setSignatoryDesignation(e.target.value)}
                  className="w-full px-3 py-2 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] text-[var(--wl-text)] text-xs focus:outline-none focus:border-teal-500/30"
                />
              </div>

              <div className="pt-3 border-t border-[var(--wl-border)] flex gap-2 justify-end">
                <button
                  type="button"
                  onClick={() => setIssueModalRecord(null)}
                  disabled={isSubmittingIssue}
                  className="px-4 py-2 rounded-xl bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-xs font-semibold text-[var(--wl-text-secondary)] transition"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingIssue}
                  className="px-5 py-2 rounded-xl bg-gradient-to-r from-teal-600 to-cyan-600 hover:from-teal-500 hover:to-cyan-500 text-white font-bold text-xs transition flex items-center gap-1.5 shadow"
                >
                  {isSubmittingIssue ? (
                    <span className="w-3.5 h-3.5 border-2 border-white border-t-transparent rounded-full animate-spin inline-block"></span>
                  ) : null}
                  Confirm &amp; Issue Certificate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Certificate Preview Modal */}
      {previewModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="relative w-full max-w-2xl bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl p-6 shadow-2xl">
            <button
              type="button"
              onClick={() => setPreviewModal(null)}
              className="absolute top-4 right-4 text-[var(--wl-text-muted)] hover:text-[var(--wl-text)]"
            >
              ✕
            </button>

            <span className="text-[10px] uppercase font-bold tracking-widest text-[var(--wl-accent-text)] block mb-1">
              CREDENTIAL PREVIEW
            </span>
            <h3 className="text-base font-extrabold text-[var(--wl-text)] mb-3">
              Official Certificate Layout Preview
            </h3>

            {/* Mock Certificate Canvas Preview */}
            <div className="p-6 rounded-xl bg-[#F8FAFC] text-[#101D2C] border-4 border-[#101D2C] relative shadow-inner">
              <div className="border border-[#FF7900] p-4 text-center">
                <span className="text-[9px] font-bold tracking-widest uppercase text-[#FF7900] block">
                  WORKLEDGER VERIFIED WORK. EARNED CREDIT.
                </span>
                <h4 className="text-base font-black tracking-wider uppercase mt-1">
                  CERTIFICATE OF INTERNSHIP COMPLETION
                </h4>
                <p className="text-[10px] text-[var(--wl-text-subtle)] italic mt-1">This is to certify that</p>
                <h2 className="text-xl font-extrabold tracking-tight text-[#101D2C] mt-2">
                  {previewModal.student?.name}
                </h2>
                <p className="text-[10px] text-[var(--wl-text-subtle)]">
                  Registration No: {previewModal.student?.registrationNumber} | Department of {previewModal.student?.department}
                </p>
                <p className="text-[10px] text-gray-700 mt-2">
                  has successfully completed an accredited internship as <strong>{previewModal.opportunity?.title}</strong> at <strong>{previewModal.employer?.name}</strong>.
                </p>

                <div className="grid grid-cols-3 gap-2 my-3 text-center text-xs">
                  <div className="p-2 bg-white rounded border border-gray-300">
                    <span className="font-bold text-[#101D2C] block">{previewModal.checklist?.totalVerifiedHours} hrs</span>
                    <span className="text-[8px] text-[var(--wl-text-subtle)] uppercase">Verified Hours</span>
                  </div>
                  <div className="p-2 bg-white rounded border border-gray-300">
                    <span className="font-bold text-[#FF7900] block">{previewModal.checklist?.creditsEarned} Cr</span>
                    <span className="text-[8px] text-[var(--wl-text-subtle)] uppercase">NEP Credits</span>
                  </div>
                  <div className="p-2 bg-white rounded border border-gray-300">
                    <span className="font-bold text-[var(--wl-accent-text)] block">{previewModal.checklist?.evaluationScore}/100</span>
                    <span className="text-[8px] text-[var(--wl-text-subtle)] uppercase">Performance</span>
                  </div>
                </div>

                <div className="flex justify-between items-end pt-2 border-t border-gray-300 text-[9px] text-[var(--wl-text-subtle)]">
                  <span>Certificate ID: WL-2026-PREVIEW</span>
                  <span>Institutional Academic Directorate</span>
                  <span>[QR Code Embedded]</span>
                </div>
              </div>
            </div>

            <div className="mt-4 flex justify-end">
              <button
                type="button"
                onClick={() => setPreviewModal(null)}
                className="px-4 py-2 rounded-xl bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-xs font-semibold text-[var(--wl-text-secondary)]"
              >
                Close Preview
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

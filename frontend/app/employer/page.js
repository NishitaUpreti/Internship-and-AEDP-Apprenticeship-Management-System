"use client";

import React, { useState, useEffect, useCallback, useSyncExternalStore } from "react";
import { useCurrentUser } from "../../lib/useCurrentUser";
import api from "../../lib/api";
import OpportunityFormModal from "../../components/opportunities/OpportunityFormModal";
import ApplicantListModal from "../../components/opportunities/ApplicantListModal";

// ─── Hash tracking (same pattern as Sidebar) ──────────────────────────────────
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
function getHashSnapshot() { return window.location.hash; }
function getHashServerSnapshot() { return ""; }

export default function EmployerDashboard() {
  const user = useCurrentUser();

  const [opportunities, setOpportunities] = useState([]);
  const [agreements, setAgreements] = useState([]);
  const [loading, setLoading] = useState(true);
  const [stats, setStats] = useState({
    totalPostings: 0,
    activePostings: 0,
    totalApplicants: 0,
    activePlacements: 0
  });

  // Modals state
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [editingOpportunity, setEditingOpportunity] = useState(null);
  const [reviewingOpportunity, setReviewingOpportunity] = useState(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [alertMessage, setAlertMessage] = useState(null);

  // Track hash client-side via useSyncExternalStore
  const hash = useSyncExternalStore(subscribeHash, getHashSnapshot, getHashServerSnapshot);

  // Derive active section from hash (strip the leading #)
  const activeSection = hash.startsWith("#") ? hash.slice(1) : "";

  // ── Smooth scroll to target section when hash changes or on navigation event ──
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

  // ── Open Post modal when #post hash is active or triggered ────────────────
  useEffect(() => {
    function handlePostModalTrigger() {
      if (window.location.hash === "#post") {
        setEditingOpportunity(null);
        setShowCreateModal(true);
      }
    }

    if (hash === "#post") {
      handlePostModalTrigger();
    }

    window.addEventListener("p15_nav", handlePostModalTrigger);
    window.addEventListener("hashchange", handlePostModalTrigger);
    window.addEventListener("popstate", handlePostModalTrigger);

    return () => {
      window.removeEventListener("p15_nav", handlePostModalTrigger);
      window.removeEventListener("hashchange", handlePostModalTrigger);
      window.removeEventListener("popstate", handlePostModalTrigger);
    };
  }, [hash]);

  // Programmatic navigation for dashboard action links and cards
  const navigateToSection = (sectionId) => {
    const targetHash = sectionId ? `#${sectionId}` : "";
    if (window.location.hash !== targetHash) {
      window.history.pushState(null, "", `/employer${targetHash}`);
    }
    window.dispatchEvent(new Event("p15_nav"));
    window.dispatchEvent(new Event("hashchange"));
    if (sectionId === "post") {
      setEditingOpportunity(null);
      setShowCreateModal(true);
    } else {
      const el = document.getElementById(sectionId || "dashboard");
      if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
      else window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const handleCloseCreateModal = useCallback(() => {
    setShowCreateModal(false);
    setEditingOpportunity(null);
    if (window.location.hash === "#post") {
      window.history.replaceState(null, "", window.location.pathname);
      window.dispatchEvent(new Event("p15_nav"));
      window.dispatchEvent(new Event("hashchange"));
    }
  }, []);

  useEffect(() => {
    let isMounted = true;
    async function fetchEmployerData() {
      try {
        const [oppsRes, statsRes, agrRes] = await Promise.all([
          api.get("/api/opportunities/employer/my").catch(() => null),
          api.get("/api/dashboard/stats").catch(() => null),
          api.get("/api/agreements/my").catch(() => null)
        ]);

        if (isMounted) {
          const opps = oppsRes?.opportunities || [];
          setOpportunities(opps);
          if (statsRes?.stats) setStats(statsRes.stats);
          if (agrRes?.agreements) setAgreements(agrRes.agreements);
        }
      } catch (err) {
        console.error("Failed to load employer data:", err);
      } finally {
        if (isMounted) setLoading(false);
      }
    }

    fetchEmployerData();
    return () => { isMounted = false; };
  }, []);

  const refreshEmployerData = useCallback(async () => {
    try {
      const [oppsRes, statsRes, agrRes] = await Promise.all([
        api.get("/api/opportunities/employer/my").catch(() => null),
        api.get("/api/dashboard/stats").catch(() => null),
        api.get("/api/agreements/my").catch(() => null)
      ]);

      if (oppsRes?.opportunities) setOpportunities(oppsRes.opportunities);
      if (statsRes?.stats) setStats(statsRes.stats);
      if (agrRes?.agreements) setAgreements(agrRes.agreements);
    } catch (err) {
      console.error("Failed to refresh opportunities:", err);
    }
  }, []);

  const handleCreateOrUpdate = async (formData) => {
    try {
      setIsSubmitting(true);
      if (editingOpportunity) {
        await api.put(`/api/opportunities/${editingOpportunity._id}`, formData);
        setAlertMessage({
          type: "success",
          text: `Opportunity "${formData.title}" updated successfully.`
        });
      } else {
        await api.post("/api/opportunities", formData);
        setAlertMessage({
          type: "success",
          text: `Opportunity "${formData.title}" created successfully.`
        });
      }
      setShowCreateModal(false);
      setEditingOpportunity(null);
      if (window.location.hash === "#post") {
        window.history.replaceState(null, "", window.location.pathname);
        window.dispatchEvent(new Event("p15_nav"));
        window.dispatchEvent(new Event("hashchange"));
      }
      await refreshEmployerData();
    } catch (err) {
      setAlertMessage({
        type: "error",
        text: err.data?.message || err.data?.error || err.message || "Failed to save opportunity."
      });
      throw err;
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleDeleteOpportunity = async (oppId, title) => {
    if (!window.confirm(`Are you sure you want to delete "${title}"?`)) return;

    try {
      await api.delete(`/api/opportunities/${oppId}`);
      setAlertMessage({
        type: "info",
        text: `Opportunity "${title}" deleted.`
      });
      await refreshEmployerData();
    } catch (err) {
      alert(err.message || "Failed to delete opportunity.");
    }
  };

  const handleSignAgreement = async (agreementId) => {
    try {
      const res = await api.post(`/api/agreements/${agreementId}/sign`, {
        signatureReference: "EMPLOYER_VERIFIED_SIGNATURE"
      });
      setAlertMessage({
        type: "success",
        text: res.message || "Agreement signed successfully!"
      });
      await refreshEmployerData();
    } catch (err) {
      alert(err.message || "Failed to sign agreement.");
    }
  };

  // ── Active section ring helper ──────────────────────────────────────────────
  const activeCls = "bg-[var(--wl-surface)] border-orange-500/30 shadow-orange-900/10 shadow-lg";
  const inactiveCls = "bg-[var(--wl-surface)] border-[var(--wl-border)]";

  return (
    <div className="space-y-8 text-[var(--wl-text)]">
      {/* Toast Alert */}
      {alertMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 shadow-lg ${
            alertMessage.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
              : "bg-blue-500/15 border-blue-500/30 text-blue-500"
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>{alertMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setAlertMessage(null)}
            className="text-xs uppercase tracking-wider font-semibold opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ── DASHBOARD / Welcome Banner ───────────────────────────────────────── */}
      <div
        id="dashboard"
        className={`p-6 rounded-2xl bg-[var(--wl-surface)] border shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 scroll-mt-20 transition-all ${
          activeSection === "" || activeSection === "dashboard"
            ? "border-orange-500/30 ring-1 ring-orange-500/20"
            : "border-[var(--wl-border)]"
        }`}
      >
        <div>
          <span className="text-xs uppercase font-bold text-emerald-500 tracking-wider">
            Employer Administration
          </span>
          <h1 className="text-2xl font-extrabold text-[var(--wl-text)] mt-1">
            {user?.name || "Partner Organization"}
          </h1>
          <p className="text-xs text-[var(--wl-text-muted)] mt-1 flex items-center gap-2">
            <span>Authorized Employer Admin</span>
            <span>|</span>
            <span>
              UID: <span className="text-orange-400 font-mono font-bold">{user?.uid || "EMP-000001"}</span>
            </span>
          </p>
        </div>

        <button
          type="button"
          onClick={() => navigateToSection("post")}
          className="px-4 py-2.5 bg-orange-600 hover:bg-orange-500 text-white text-xs font-bold rounded-xl shadow-lg transition-colors flex items-center gap-2 cursor-pointer"
        >
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
          </svg>
          Post New Opportunity
        </button>
      </div>

      {/* Overview Cards (Live backend data with interactive section jump links) */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("opportunities")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("opportunities");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Active Postings</span>
          <p className="text-2xl font-bold text-[var(--wl-text)] mt-1">{stats.activePostings}</p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Live on student board ({stats.totalPostings} total)</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("applicants")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("applicants");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Candidate Applications</span>
          <p className="text-2xl font-bold text-orange-400 mt-1">{stats.totalApplicants}</p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Submitted across all positions</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("interns")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("interns");
            }
          }}
          className="p-4 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] hover:border-orange-500/40 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-medium uppercase tracking-wider block">Active Placements</span>
          <p className="text-2xl font-bold text-emerald-500 mt-1">{stats.activePlacements}</p>
          <span className="text-[10px] text-[var(--wl-text-subtle)] mt-1 block">Executed tripartite contracts</span>
        </div>
      </div>

      {/* ── POST OPPORTUNITY anchor ──────────────────────────────────────────── */}
      {/* Invisible scroll target. The modal is opened by the hash effect above. */}
      <div id="post" className="scroll-mt-20 -mt-4" aria-hidden="true" />

      {/* ── REVIEW APPLICANTS section ───────────────────────────────────────── */}
      <div
        id="applicants"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "applicants" ? activeCls : inactiveCls
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="text-lg font-bold text-[var(--wl-text)]">Review Applicants</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">
              Select an opportunity to view its candidate pool, change statuses and extend offers
            </p>
          </div>
          <span className="text-xs font-mono text-[var(--wl-text-secondary)] bg-[var(--wl-recessed)] px-3 py-1.5 rounded-lg border border-[var(--wl-border)]">
            Opportunities: <strong className="text-orange-400">{opportunities.length}</strong>
          </span>
        </div>

        {loading ? (
          <div className="py-10 text-center text-[var(--wl-text-muted)]">
            <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <span className="text-xs">Loading opportunities...</span>
          </div>
        ) : opportunities.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
            <svg className="w-10 h-10 mx-auto text-[var(--wl-text-subtle)] mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
            </svg>
            <p className="font-semibold text-[var(--wl-text-secondary)]">No opportunities posted yet.</p>
            <p className="text-[11px] mt-1 text-[var(--wl-text-subtle)]">Post an opportunity first to start reviewing applicants.</p>
            <button
              type="button"
              onClick={() => navigateToSection("post")}
              className="mt-4 px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-semibold text-xs rounded-xl shadow transition-colors cursor-pointer"
            >
              Post Opportunity
            </button>
          </div>
        ) : (
          <div className="space-y-3">
            {opportunities.map((opp) => (
              <div
                key={opp._id}
                className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-4 border-[var(--wl-border)] transition-all flex flex-col sm:flex-row sm:items-center justify-between gap-3"
              >
                <div className="space-y-0.5">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span
                      className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                        opp.status === "OPEN"
                          ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                          : opp.status === "DRAFT"
                          ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                          : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border-[var(--wl-border)]"
                      }`}
                    >
                      {opp.status}
                    </span>
                    <h3 className="text-sm font-bold text-[var(--wl-text)]">{opp.title}</h3>
                  </div>
                  <p className="text-xs text-[var(--wl-text-muted)]">
                    {typeof opp.location === "object" ? opp.location?.city : opp.location || "Remote"} ·{" "}
                    {opp.applicantCount || 0} applicant{opp.applicantCount !== 1 ? "s" : ""}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setReviewingOpportunity(opp);
                  }}
                  className="shrink-0 px-4 py-2 text-xs font-semibold text-orange-300 hover:text-white bg-orange-950/60 hover:bg-orange-900/60 border border-orange-800/60 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0z" />
                  </svg>
                  View Applicants ({opp.applicantCount || 0})
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* ── MANAGE POSTINGS section ─────────────────────────────────────────── */}
      <div
        id="opportunities"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "opportunities" ? activeCls : inactiveCls
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="text-lg font-bold text-[var(--wl-text)]">Manage Opportunity Postings</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">
              View, edit, or close current job listings and monitor candidate volume
            </p>
          </div>
          <button
            type="button"
            onClick={() => navigateToSection("post")}
            className="text-xs font-semibold px-3 py-1.5 bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-orange-400 rounded-xl transition-colors cursor-pointer"
          >
            + New Role
          </button>
        </div>

        {loading ? (
          <div className="py-16 text-center text-[var(--wl-text-muted)]">
            <div className="w-6 h-6 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <span className="text-xs">Loading organization postings...</span>
          </div>
        ) : opportunities.length === 0 ? (
          <div className="p-10 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
            <svg className="w-12 h-12 mx-auto text-[var(--wl-text-subtle)] mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M19 11H5m14 0a2 2 0 012 2v6a2 2 0 01-2 2H5a2 2 0 01-2-2v-6a2 2 0 012-2m14 0V9a2 2 0 00-2-2M5 11V9a2 2 0 012-2m0 0V5a2 2 0 012-2h6a2 2 0 012 2v2M7 7h10" />
            </svg>
            <p className="font-semibold text-[var(--wl-text-secondary)]">No active postings found for your organization.</p>
            <p className="text-[11px] mt-1 text-[var(--wl-text-subtle)]">
              Create an opportunity posting to begin receiving student applications.
            </p>
            <button
              type="button"
              onClick={() => navigateToSection("post")}
              className="mt-4 px-4 py-2 bg-orange-600 hover:bg-orange-500 text-white font-semibold text-xs rounded-xl shadow transition-colors cursor-pointer"
            >
              Post First Opportunity
            </button>
          </div>
        ) : (
          <div className="space-y-4">
            {opportunities.map((opp) => {
              const stipendDisplay =
                opp.stipend?.amount > 0
                  ? `₹${Number(opp.stipend.amount).toLocaleString("en-IN")}/${
                      opp.stipend.frequency === "LUMPSUM" ? "total" : "mo"
                    }`
                  : "Unpaid";

              return (
                <div
                  key={opp._id}
                  className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-5 border-[var(--wl-border)] transition-all flex flex-col md:flex-row md:items-center justify-between gap-4"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`text-[10px] px-2 py-0.5 rounded-full font-bold border ${
                          opp.status === "OPEN"
                            ? "bg-emerald-500/15 text-emerald-500 border-emerald-500/30"
                            : opp.status === "DRAFT"
                            ? "bg-amber-500/15 text-amber-500 border-amber-500/30"
                            : "bg-[var(--wl-surface-alt)] text-[var(--wl-text-muted)] border-[var(--wl-border)]"
                        }`}
                      >
                        {opp.status}
                      </span>
                      <span className="text-[10px] px-2 py-0.5 rounded-full font-medium bg-[var(--wl-surface)] text-[var(--wl-text-secondary)] border border-[var(--wl-border)]">
                        {opp.type === "APPRENTICESHIP" ? "AEDP Apprenticeship" : opp.type}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[var(--wl-text)]">{opp.title}</h3>

                    <div className="flex flex-wrap items-center gap-3 text-xs text-[var(--wl-text-muted)]">
                      <span>Stipend: <strong className="text-emerald-500">{stipendDisplay}</strong></span>
                      <span>•</span>
                      <span>Location: {typeof opp.location === "object" ? opp.location?.city : opp.location || "Remote"}</span>
                      <span>•</span>
                      <span>Openings: {opp.openings || opp.openPositions || 1}</span>
                      <span>•</span>
                      <span>
                        Deadline:{" "}
                        {opp.applicationDeadline
                          ? new Date(opp.applicationDeadline).toLocaleDateString()
                          : "None"}
                      </span>
                    </div>
                  </div>

                  {/* Actions & Applicant Pill */}
                  <div className="flex flex-wrap items-center gap-3 pt-2 md:pt-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setReviewingOpportunity(opp);
                      }}
                      className="px-3.5 py-2 text-xs font-semibold text-orange-300 hover:text-white bg-orange-950/60 hover:bg-orange-900/60 border border-orange-800/60 rounded-xl transition-colors flex items-center gap-1.5 cursor-pointer"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 20h5v-2a3 3 0 00-5.356-1.857M17 20H7m10 0v-2c0-.656-.126-1.283-.356-1.857M7 20H2v-2a3 3 0 015.356-1.857M7 20v-2c0-.656.126-1.283.356-1.857m0 0a5.002 5.002 0 019.288 0M15 7a3 3 0 11-6 0 3 3 0 016 0zm6 3a2 2 0 11-4 0 2 2 0 014 0zM7 10a2 2 0 11-4 0 2 2 0 014 0z" />
                      </svg>
                      Applicants ({opp.applicantCount || 0})
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        setEditingOpportunity(opp);
                        setShowCreateModal(true);
                      }}
                      className="px-3 py-2 text-xs font-semibold text-[var(--wl-text-secondary)] hover:text-[var(--wl-text)] bg-[var(--wl-surface)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] rounded-xl transition-colors cursor-pointer"
                    >
                      Edit
                    </button>

                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        handleDeleteOpportunity(opp._id, opp.title);
                      }}
                      className="p-2 text-rose-500 hover:text-white hover:bg-rose-500/15 border border-rose-500/30 rounded-xl transition-colors cursor-pointer"
                      title="Delete Posting"
                    >
                      <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                      </svg>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* ── ACTIVE INTERNS section ──────────────────────────────────────────── */}
      <div
        id="interns"
        className={`p-6 rounded-2xl border transition-colors duration-200 scroll-mt-20 ${
          activeSection === "interns" ? activeCls : inactiveCls
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-bold text-[var(--wl-text)] mb-1">Active Placement Roster &amp; Tripartite Agreements</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">Formal contracts linking student interns, enterprise supervisors, and academic faculty</p>
          </div>
          <span className="text-xs font-mono text-[var(--wl-text-secondary)] bg-[var(--wl-recessed)] px-3 py-1.5 rounded-lg border border-[var(--wl-border)]">
            Total Placed: <strong className="text-emerald-500">{agreements.length}</strong>
          </span>
        </div>

        {agreements.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)]">
            <p className="font-semibold text-[var(--wl-text-secondary)]">No active placement agreements formalized yet.</p>
            <p className="text-[11px] mt-1 text-[var(--wl-text-subtle)]">
              When student offers are accepted, tripartite agreements are generated for mutual counter-signature.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3">Student Name</th>
                  <th className="py-2.5 px-3">Faculty Mentor</th>
                  <th className="py-2.5 px-3">Contract Status</th>
                  <th className="py-2.5 px-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#262e38]">
                {agreements.map((agr) => (
                  <tr key={agr._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                    <td className="py-3 px-3 font-semibold text-[var(--wl-text)]">
                      {agr.studentId?.name || "Student"}
                      <span className="block text-[11px] text-[var(--wl-text-muted)] font-normal">
                        ID: {agr.studentId?.studentId || agr.studentId?.universityId || "N/A"}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-[var(--wl-text-secondary)]">
                      {agr.facultySupervisorId?.name || "Faculty Mentor"}
                    </td>
                    <td className="py-3 px-3">
                      <span
                        className={`px-2 py-0.5 rounded text-[10px] font-bold ${
                          agr.status === "EXECUTED"
                            ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                            : "bg-amber-500/15 text-amber-500 border border-amber-500/30"
                        }`}
                      >
                        {agr.status}
                      </span>
                    </td>
                    <td className="py-3 px-3 text-right">
                      {agr.status !== "EXECUTED" && (
                        <button
                          type="button"
                          onClick={(e) => {
                            e.stopPropagation();
                            handleSignAgreement(agr._id);
                          }}
                          className="px-3 py-1 bg-amber-500 hover:bg-amber-400 text-black font-semibold rounded-lg text-xs transition-colors cursor-pointer"
                        >
                          Sign Contract
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Create / Edit Opportunity Modal */}
      {showCreateModal && (
        <OpportunityFormModal
          opportunityToEdit={editingOpportunity}
          isSubmitting={isSubmitting}
          onClose={handleCloseCreateModal}
          onSubmit={handleCreateOrUpdate}
        />
      )}

      {/* Review Applicants Modal */}
      {reviewingOpportunity && (
        <ApplicantListModal
          opportunity={reviewingOpportunity}
          onClose={() => {
            setReviewingOpportunity(null);
            refreshEmployerData();
          }}
        />
      )}
    </div>
  );
}

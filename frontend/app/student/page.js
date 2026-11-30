"use client";

import React, { useState, useEffect, useSyncExternalStore } from "react";
import { useCurrentUser } from "../../lib/useCurrentUser";
import api from "../../lib/api";
import { uploadResumeFile, API_BASE_URL } from "../../lib/api";
import OpportunityCard from "../../components/opportunities/OpportunityCard";
import OpportunityFilters from "../../components/opportunities/OpportunityFilters";
import OpportunityDetailsModal from "../../components/opportunities/OpportunityDetailsModal";
import ApplicationStatusBadge from "../../components/opportunities/ApplicationStatusBadge";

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

export default function StudentDashboard() {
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
      window.history.pushState(null, "", `/student${targetHash}`);
    }
    window.dispatchEvent(new Event("p15_nav"));
    window.dispatchEvent(new Event("hashchange"));
    const el = document.getElementById(sectionId || "dashboard");
    if (el) el.scrollIntoView({ behavior: "smooth", block: "start" });
    else window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // KPIs from dashboard stats
  const [stats, setStats] = useState({
    activeApplications: 0,
    totalLoggedHours: 0,
    verifiedHours: 0,
    creditsEarned: 0,
    agreementStatus: "NOT_INITIATED"
  });

  // Opportunities state
  const [opportunities, setOpportunities] = useState([]);
  const [totalOpportunities, setTotalOpportunities] = useState(0);
  const [loadingOpportunities, setLoadingOpportunities] = useState(true);
  const [filters, setFilters] = useState({
    search: "",
    type: "ALL",
    locationType: "ALL",
    location: "",
    sort: "newest"
  });

  // Applications state
  const [applications, setApplications] = useState([]);
  const [loadingApplications, setLoadingApplications] = useState(true);

  // Agreements state
  const [agreements, setAgreements] = useState([]);

  // Hours state
  const [hourLogs, setHourLogs] = useState([]);
  const [hourForm, setHourForm] = useState({
    agreementId: "",
    date: new Date().toISOString().split("T")[0],
    hours: 8,
    description: ""
  });
  const [isSubmittingHours, setIsSubmittingHours] = useState(false);

  // Credits state
  const [creditSummary, setCreditSummary] = useState(null);
  const [creditMappings, setCreditMappings] = useState([]);
  const [isClaimingCredit, setIsClaimingCredit] = useState(false);

  // Evaluations state
  const [evaluations, setEvaluations] = useState([]);

  // Certificates state
  const [certificates, setCertificates] = useState([]);
  const [qrModal, setQrModal] = useState(null); // certificate object

  // Active modal
  const [selectedOpportunity, setSelectedOpportunity] = useState(null);
  const [isSubmittingApp, setIsSubmittingApp] = useState(false);
  const [actionMessage, setActionMessage] = useState(null);

  // Offer review modal
  const [offerModal, setOfferModal] = useState(null); // { application, offer }
  const [offerLoading, setOfferLoading] = useState(false);
  const [offerActionLoading, setOfferActionLoading] = useState(false);

  // Fetch opportunities when filters change with debouncing for search
  useEffect(() => {
    let isMounted = true;
    const timer = setTimeout(async () => {
      try {
        setLoadingOpportunities(true);
        const queryParams = new URLSearchParams();

        if (filters.search && filters.search.trim()) {
          queryParams.set("search", filters.search.trim());
        }

        if (filters.type && filters.type !== "ALL") {
          queryParams.set("type", filters.type);
        }

        // Resolve Work Mode and City filters for backend location matching
        const modeKeyword =
          filters.locationType === "REMOTE"
            ? "Remote"
            : filters.locationType === "HYBRID"
            ? "Hybrid"
            : filters.locationType === "ON_SITE"
            ? "On-Site"
            : "";
        const cityKeyword = filters.location ? filters.location.trim() : "";

        let resolvedLocation = "";
        if (cityKeyword && modeKeyword) {
          resolvedLocation = `${cityKeyword}.*${modeKeyword}`;
        } else if (cityKeyword) {
          resolvedLocation = cityKeyword;
        } else if (modeKeyword) {
          resolvedLocation = modeKeyword;
        }

        if (resolvedLocation) {
          queryParams.set("location", resolvedLocation);
        }

        if (filters.sort) {
          queryParams.set("sortBy", filters.sort);
        }

        const queryString = queryParams.toString();
        const endpoint = queryString ? `/api/opportunities?${queryString}` : "/api/opportunities";

        const res = await api.get(endpoint);
        if (isMounted) {
          const rawOpps = res.opportunities || [];
          const normalizedOpps = rawOpps.map((opp) => ({
            ...opp,
            requirements: {
              ...opp.requirements,
              skills: opp.requirements?.skills || opp.skills || []
            },
            locationType: opp.locationType || (
              typeof opp.location === "string" && opp.location.toLowerCase().includes("remote")
                ? "REMOTE"
                : typeof opp.location === "string" && (opp.location.toLowerCase().includes("on-site") || opp.location.toLowerCase().includes("onsite"))
                ? "ON_SITE"
                : "HYBRID"
            )
          }));
          setOpportunities(normalizedOpps);
          setTotalOpportunities(res.pagination?.total || normalizedOpps.length);
        }
      } catch (err) {
        console.error("Failed to fetch opportunities:", err);
      } finally {
        if (isMounted) setLoadingOpportunities(false);
      }
    }, filters.search ? 250 : 0);

    return () => {
      isMounted = false;
      clearTimeout(timer);
    };
  }, [filters]);

  // Fetch student applications, stats, agreements, hours, and credits on mount
  useEffect(() => {
    let isMounted = true;
    async function fetchInitialData() {
      try {
        const [statsRes, appsRes, agreementsRes, hoursRes, creditsRes, evalsRes, mappingsRes, certsRes] = await Promise.all([
          api.get("/api/dashboard/stats").catch(() => null),
          api.get("/api/applications/my").catch(() => null),
          api.get("/api/agreements/my").catch(() => null),
          api.get("/api/hours/my").catch(() => null),
          api.get("/api/credits/my").catch(() => null),
          api.get("/api/evaluations/my").catch(() => null),
          api.get("/api/credits/mappings").catch(() => null),
          api.get("/api/certificates/my-certificates").catch(() => null)
        ]);

        if (isMounted) {
          if (statsRes?.stats) setStats(statsRes.stats);
          if (appsRes?.applications) setApplications(appsRes.applications);
          if (agreementsRes?.agreements) {
            setAgreements(agreementsRes.agreements);
            if (agreementsRes.agreements.length > 0) {
              const activeAgr = agreementsRes.agreements.find((a) => a.status === "EXECUTED") || agreementsRes.agreements[0];
              setHourForm((prev) => ({
                ...prev,
                agreementId: prev.agreementId || activeAgr._id
              }));
            }
          }
          if (hoursRes?.hourLogs) setHourLogs(hoursRes.hourLogs);
          if (creditsRes) setCreditSummary(creditsRes);
          if (evalsRes?.evaluations) setEvaluations(evalsRes.evaluations);
          if (mappingsRes?.mappings) setCreditMappings(mappingsRes.mappings);
          if (certsRes?.certificates) setCertificates(certsRes.certificates);
        }
      } catch (err) {
        console.error("Failed to load student data:", err);
      } finally {
        if (isMounted) setLoadingApplications(false);
      }
    }

    fetchInitialData();
    return () => {
      isMounted = false;
    };
  }, []);

  const refreshDashboard = async () => {
    try {
      const [statsRes, appsRes, agreementsRes, hoursRes, creditsRes, evalsRes, mappingsRes] = await Promise.all([
        api.get("/api/dashboard/stats").catch(() => null),
        api.get("/api/applications/my").catch(() => null),
        api.get("/api/agreements/my").catch(() => null),
        api.get("/api/hours/my").catch(() => null),
        api.get("/api/credits/my").catch(() => null),
        api.get("/api/evaluations/my").catch(() => null),
        api.get("/api/credits/mappings").catch(() => null)
      ]);

      if (statsRes?.stats) setStats(statsRes.stats);
      if (appsRes?.applications) setApplications(appsRes.applications);
      if (agreementsRes?.agreements) {
        setAgreements(agreementsRes.agreements);
        if (agreementsRes.agreements.length > 0) {
          const activeAgr = agreementsRes.agreements.find((a) => a.status === "EXECUTED") || agreementsRes.agreements[0];
          setHourForm((prev) => ({
            ...prev,
            agreementId: prev.agreementId || activeAgr._id
          }));
        }
      }
      if (hoursRes?.hourLogs) setHourLogs(hoursRes.hourLogs);
      if (creditsRes) setCreditSummary(creditsRes);
      if (evalsRes?.evaluations) setEvaluations(evalsRes.evaluations);
      if (mappingsRes?.mappings) setCreditMappings(mappingsRes.mappings);
    } catch (err) {
      console.error("Failed to refresh dashboard:", err);
    }
  };

  const handleFilterChange = (field, value) => {
    setLoadingOpportunities(true);
    setFilters((prev) => ({ ...prev, [field]: value }));
  };

  const handleFilterReset = () => {
    setLoadingOpportunities(true);
    setFilters({
      search: "",
      type: "ALL",
      locationType: "ALL",
      location: "",
      sort: "newest"
    });
  };

  const handleApplySubmit = async (opportunityId, { coverNote, resumeFile }) => {
    try {
      setIsSubmittingApp(true);
      // 1. Post application first to get application ID
      const res = await api.post("/api/applications", {
        opportunityId,
        coverNote
      });

      const applicationId = res.application?._id || res.applicationId;

      // 2. If a resumeFile was provided, upload it
      if (resumeFile && applicationId) {
        try {
          const fileData = await uploadResumeFile(resumeFile);
          const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
          const uploadRes = await fetch(`${API_BASE_URL}/api/resumes/upload`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
              Authorization: `Bearer ${token}`
            },
            body: JSON.stringify({
              fileData,
              fileName: resumeFile.name,
              mimeType: resumeFile.type,
              sizeBytes: resumeFile.size,
              applicationId
            })
          });
          if (!uploadRes.ok) {
            console.warn("Resume upload failed (application was still submitted).");
          }
        } catch (uploadErr) {
          console.warn("Resume upload error:", uploadErr);
        }
      }

      setActionMessage({
        type: "success",
        text: res.message || "Application submitted successfully!"
      });
      setSelectedOpportunity(null);
      await refreshDashboard();
    } catch (err) {
      throw err;
    } finally {
      setIsSubmittingApp(false);
    }
  };

  const handleDownloadResume = async (resumeId, fileName) => {
    try {
      const token = typeof window !== "undefined" ? localStorage.getItem("token") : null;
      const res = await fetch(`${API_BASE_URL}/api/resumes/${resumeId}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) throw new Error("Failed to download resume");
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

  const handleWithdrawApplication = async (applicationId) => {
    if (!window.confirm("Are you sure you want to withdraw this application?")) return;

    try {
      await api.post(`/api/applications/${applicationId}/withdraw`, {});
      setActionMessage({
        type: "info",
        text: "Application withdrawn successfully."
      });
      await refreshDashboard();
    } catch (err) {
      alert(err.message || "Failed to withdraw application.");
    }
  };

  const handleLogHoursSubmit = async (e) => {
    e.preventDefault();
    if (!hourForm.agreementId) {
      alert("Please select an active placement agreement.");
      return;
    }

    try {
      setIsSubmittingHours(true);
      await api.post("/api/hours", {
        agreementId: hourForm.agreementId,
        date: hourForm.date,
        hours: Number(hourForm.hours),
        description: hourForm.description
      });
      setActionMessage({
        type: "success",
        text: "Work hours logged and submitted for supervisor verification."
      });
      setHourForm((prev) => ({ ...prev, description: "" }));
      await refreshDashboard();
    } catch (err) {
      alert(err.message || "Failed to log hours.");
    } finally {
      setIsSubmittingHours(false);
    }
  };

  const handleClaimCredit = async (mappingId) => {
    if (!agreements[0]?._id) {
      alert("An active tripartite agreement is required to claim NEP credits.");
      return;
    }

    try {
      setIsClaimingCredit(true);
      await api.post("/api/credits/request", {
        agreementId: agreements[0]._id,
        creditMappingId: mappingId,
        remarks: "Official NEP credit endorsement request submitted by student."
      });
      setActionMessage({
        type: "success",
        text: "NEP credit approval request submitted to your faculty mentor."
      });
      await refreshDashboard();
    } catch (err) {
      alert(err.message || "Failed to submit credit claim.");
    } finally {
      setIsClaimingCredit(false);
    }
  };

  const handleSignAgreement = async (agreementId) => {
    try {
      const res = await api.post(`/api/agreements/${agreementId}/sign`, {
        signatureReference: "STUDENT_VERIFIED_SIGNATURE"
      });
      setActionMessage({
        type: "success",
        text: res.message || "Agreement signed successfully!"
      });
      await refreshDashboard();
    } catch (err) {
      alert(err.message || "Failed to sign agreement.");
    }
  };

  const handleViewOffer = async (application) => {
    setOfferLoading(true);
    setOfferModal({ application, offer: null });
    try {
      const res = await api.get(`/api/applications/${application._id}/offer`);
      setOfferModal({ application, offer: res.offer });
    } catch (err) {
      setOfferModal(null);
      setActionMessage({ type: "error", text: err.message || "Failed to load offer details." });
    } finally {
      setOfferLoading(false);
    }
  };

  const handleAcceptOffer = async (applicationId) => {
    setOfferActionLoading(true);
    try {
      const res = await api.post(`/api/applications/${applicationId}/accept-offer`, {});
      setOfferModal(null);
      setActionMessage({
        type: "success",
        text: res.message || "Offer accepted! Your placement agreement has been initiated."
      });
      await refreshDashboard();
    } catch (err) {
      alert(err.message || "Failed to accept offer.");
    } finally {
      setOfferActionLoading(false);
    }
  };

  const handleDeclineOffer = async (applicationId) => {
    if (!window.confirm("Are you sure you want to decline this offer? This action cannot be undone.")) return;
    setOfferActionLoading(true);
    try {
      const res = await api.post(`/api/applications/${applicationId}/decline-offer`, {});
      setOfferModal(null);
      setActionMessage({
        type: "info",
        text: res.message || "Offer declined."
      });
      await refreshDashboard();
    } catch (err) {
      alert(err.message || "Failed to decline offer.");
    } finally {
      setOfferActionLoading(false);
    }
  };

  const handleDownloadCertificate = async (certificateNumber) => {
    try {
      const token = localStorage.getItem("token");
      const apiUrl = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";
      const res = await fetch(`${apiUrl}/api/certificates/${certificateNumber}/download`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      if (!res.ok) {
        throw new Error("Failed to download certificate.");
      }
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
      console.error("Certificate download error:", err);
      alert(err.message || "Failed to download certificate. Please try again.");
    }
  };

  const appliedOppIds = new Set(
    applications
      .filter((app) => app.status !== "WITHDRAWN")
      .map((app) => (typeof app.opportunityId === "object" ? app.opportunityId?._id : app.opportunityId))
  );

  return (
    <div className="space-y-8 text-[var(--wl-text)]">
      {/* Toast Notification */}
      {actionMessage && (
        <div
          className={`p-4 rounded-xl border flex items-center justify-between gap-3 shadow-lg ${
            actionMessage.type === "success"
              ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
              : actionMessage.type === "error"
              ? "bg-rose-500/15 border-rose-500/30 text-rose-500"
              : "bg-blue-500/15 border-blue-500/30 text-blue-500"
          }`}
        >
          <div className="flex items-center gap-2 text-sm font-medium">
            <svg className="w-5 h-5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
            </svg>
            <span>{actionMessage.text}</span>
          </div>
          <button
            type="button"
            onClick={() => setActionMessage(null)}
            className="text-xs uppercase tracking-wider font-semibold opacity-75 hover:opacity-100"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Welcome Banner */}
      <div
        id="dashboard"
        className={`p-6 rounded-2xl bg-[var(--wl-surface)] border transition-all duration-200 shadow-xl flex flex-col md:flex-row justify-between items-start md:items-center gap-4 scroll-mt-20 ${
          activeSection === "" || activeSection === "dashboard"
            ? "border-[#FF7900]/50 ring-1 ring-[#FF7900]/30 shadow-orange-950/20 shadow-xl"
            : "border-[var(--wl-border)]"
        }`}
      >
        <div className="min-w-0 flex-1">
          <div className="flex items-center gap-2 mb-1.5">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-[11px] uppercase font-bold tracking-wider text-[var(--wl-accent-text)] bg-[#FF7900]/12 border border-[#FF7900]/40">
              <span className="w-1.5 h-1.5 rounded-full bg-[#FF7900] animate-pulse"></span>
              Student Workspace
            </span>
          </div>
          <h1 className="text-2xl font-extrabold text-[var(--wl-text)]">
            Welcome back, {user?.name || "Student"}!
          </h1>
          <p className="text-xs text-[var(--wl-text-muted)] mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1">
            {user?.uid && (
              <span>
                UID: <span className="text-[var(--wl-accent-text)] font-mono font-bold">{user.uid}</span>
              </span>
            )}
            <span>
              Registration No: <span className="text-[var(--wl-text)] font-mono font-semibold">{user?.registrationNumber || user?.universityId || user?.studentId || "N/A"}</span>
            </span>
            {(user?.cgpa || user?.currentCgpa || user?.academicDetails?.cgpa) && (
              <span>
                CGPA: <span className="text-[var(--wl-accent-text)] font-mono font-bold">{user?.cgpa || user?.currentCgpa || user?.academicDetails?.cgpa}</span>
              </span>
            )}
            <span>
              Department: <span className="text-[var(--wl-text)] font-semibold">{user?.department || "Computer Science & Engineering"}</span>
            </span>
          </p>
        </div>
        <div className="flex flex-wrap sm:flex-nowrap items-center justify-end gap-2.5 shrink-0">
          <div className="px-3.5 py-2 rounded-xl bg-[var(--wl-recessed)] border border-teal-500/30 text-[var(--wl-accent-text)] text-xs font-semibold flex items-center gap-2 shadow-sm whitespace-nowrap">
            <span className="w-2 h-2 rounded-full bg-[#FF7900] animate-pulse"></span>
            Academic Status: ACTIVE
          </div>
          <button
            type="button"
            onClick={() => navigateToSection("opportunities")}
            className="px-4 py-2 bg-[#FF7900] hover:bg-[#FF7900]/90 text-white text-xs font-bold rounded-xl shadow-lg transition-all flex items-center gap-1.5 whitespace-nowrap"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M21 13.255A23.931 23.931 0 0112 15c-3.183 0-6.22-.62-9-1.745M16 6V4a2 2 0 00-2-2h-4a2 2 0 00-2 2v2m4 6h.01M5 20h14a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z" />
            </svg>
            Explore Opportunities
          </button>
        </div>
      </div>

      {/* KPI Overview Cards (Connected to live backend) */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("applications")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("applications");
            }
          }}
          className="p-5 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] border-l-4 border-l-[#FF7900] hover:border-[#FF7900]/60 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer group shadow-lg select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-semibold uppercase tracking-wider block group-hover:text-[var(--wl-accent-text)] transition-colors">Active Applications</span>
          <p className="text-3xl font-black text-[#FF7900] mt-1.5">{stats.activeApplications}</p>
          <span className="text-[11px] text-[var(--wl-text-muted)] mt-1.5 block group-hover:text-[var(--wl-text)] transition-colors">In review by employers &rarr;</span>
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
          className="p-5 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] border-l-4 border-l-[#16A99C] hover:border-[#FF7900]/60 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer group shadow-lg select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-semibold uppercase tracking-wider block group-hover:text-[var(--wl-accent-text)] transition-colors">Verified Work Hours</span>
          <p className="text-3xl font-black text-[var(--wl-accent-text)] mt-1.5">
            {stats.verifiedHours} <span className="text-xs text-[var(--wl-text-muted)] font-normal">/ {stats.totalLoggedHours} total hrs</span>
          </p>
          <span className="text-[11px] text-[var(--wl-text-muted)] mt-1.5 block group-hover:text-[var(--wl-text)] transition-colors">Validated by industry mentor &rarr;</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => navigateToSection("credits")}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              navigateToSection("credits");
            }
          }}
          className="p-5 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] border-l-4 border-l-[#55D6D0] hover:border-[#55D6D0]/60 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer group shadow-lg select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-semibold uppercase tracking-wider block group-hover:text-[var(--wl-accent-text)] transition-colors">NEP Credits Earned</span>
          <p className="text-3xl font-black text-[var(--wl-accent-text)] mt-1.5">
            {stats.creditsEarned} <span className="text-xs text-[var(--wl-text-muted)] font-normal">/ 12</span>
          </p>
          <span className="text-[11px] text-[var(--wl-text-muted)] mt-1.5 block group-hover:text-[var(--wl-text)] transition-colors">Degree requirement &rarr;</span>
        </div>
        <div
          role="button"
          tabIndex={0}
          onClick={() => {
            const b = document.getElementById("agreement-banner") || document.getElementById("hours");
            b?.scrollIntoView({ behavior: "smooth", block: "start" });
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" || e.key === " ") {
              e.preventDefault();
              const b = document.getElementById("agreement-banner") || document.getElementById("hours");
              b?.scrollIntoView({ behavior: "smooth", block: "start" });
            }
          }}
          className="p-5 rounded-xl bg-[var(--wl-surface)] border border-[var(--wl-border)] border-l-4 border-l-amber-500 hover:border-amber-400/60 hover:bg-[var(--wl-surface-alt)] transition-all cursor-pointer group shadow-lg select-none"
        >
          <span className="text-[11px] text-[var(--wl-text-muted)] font-semibold uppercase tracking-wider block group-hover:text-amber-500 transition-colors">Tripartite Agreement</span>
          <span className={`inline-block px-2.5 py-1 rounded-lg text-xs font-bold mt-2 ${
            stats.agreementStatus === "EXECUTED"
              ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
              : stats.agreementStatus === "PENDING_SIGNATURE"
              ? "bg-[#FF7900]/12 text-[var(--wl-accent-text)] border border-[#FF7900]/40"
              : "bg-[var(--wl-recessed)] text-[var(--wl-text-muted)] border border-[var(--wl-border)]"
          }`}>
            {stats.agreementStatus === "EXECUTED" ? "Fully Executed (Active)" : stats.agreementStatus === "PENDING_SIGNATURE" ? "Pending Signatures" : "Not Initiated"}
          </span>
          <span className="text-[11px] text-[var(--wl-text-muted)] mt-1.5 block group-hover:text-[var(--wl-text)] transition-colors">University - Employer - Student &rarr;</span>
        </div>
      </div>

      {/* Tripartite Agreements Sign-off Banner if pending */}
      {agreements.length > 0 && agreements.some((a) => a.status === "PENDING_SIGNATURE") && (
        <div id="agreement-banner" className="p-5 rounded-2xl bg-[var(--wl-surface)] border border-[#FF7900]/50 shadow-xl flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 scroll-mt-20">
          <div>
            <span className="text-xs font-bold text-[var(--wl-accent-text)] uppercase tracking-wider bg-[#FF7900]/12 px-2.5 py-0.5 rounded-full border border-[#FF7900]/40">Action Required</span>
            <h3 className="text-base font-bold text-[var(--wl-text)] mt-1.5">Tripartite Agreement Ready for Your Digital Signature</h3>
            <p className="text-xs text-[var(--wl-text-muted)] mt-0.5">
              Review terms and digitally sign to formalize your accredited industrial placement.
            </p>
          </div>
          {agreements
            .filter((a) => a.status === "PENDING_SIGNATURE")
            .map((agr) => (
              <button
                key={agr._id}
                type="button"
                onClick={() => handleSignAgreement(agr._id)}
                className="px-5 py-2.5 text-xs font-bold text-white bg-[#FF7900] hover:bg-[#FF7900]/90 rounded-xl shadow-lg transition-all"
              >
                Sign Agreement Now
              </button>
            ))}
        </div>
      )}

      {/* Section 1: Available Opportunities */}
      <div
        id="opportunities"
        className={`p-6 rounded-2xl border transition-all duration-200 scroll-mt-20 ${
          activeSection === "opportunities"
            ? "bg-[var(--wl-surface)] border-[#FF7900]/50 ring-1 ring-[#FF7900]/30 shadow-orange-950/20 shadow-xl"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="text-lg font-bold text-[var(--wl-text)]">Available Opportunities</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">
              Browse accredited industry internships and AEDP apprenticeship openings
            </p>
          </div>
          <span className="text-xs font-bold px-3 py-1 bg-[#FF7900]/12 text-[var(--wl-accent-text)] border border-[#FF7900]/40 rounded-full w-fit">
            {totalOpportunities} Active Openings
          </span>
        </div>

        <OpportunityFilters
          filters={filters}
          onChange={handleFilterChange}
          onReset={handleFilterReset}
          totalResults={totalOpportunities}
        />

        {loadingOpportunities ? (
          <div className="py-20 text-center text-[var(--wl-text-muted)] flex flex-col items-center justify-center">
            <div className="w-8 h-8 border-2 border-orange-500 border-t-transparent rounded-full animate-spin mb-3" />
            <p className="text-sm">Loading available opportunities...</p>
          </div>
        ) : opportunities.length === 0 ? (
          <div className="py-16 text-center text-[var(--wl-text-muted)] border border-dashed border-[var(--wl-border)] rounded-xl p-8">
            <svg className="w-12 h-12 mx-auto text-[var(--wl-text-subtle)] mb-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
            </svg>
            <p className="text-base font-semibold text-[var(--wl-text-secondary)]">No opportunities match your search criteria</p>
            <p className="text-xs text-[var(--wl-text-subtle)] mt-1">Try broadening your filters or resetting the search keywords.</p>
            <button
              type="button"
              onClick={handleFilterReset}
              className="mt-4 px-4 py-2 text-xs font-semibold text-orange-400 border border-orange-800 hover:bg-orange-950/40 rounded-xl transition-colors"
            >
              Reset Filters
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {opportunities.map((opp) => (
              <OpportunityCard
                key={opp._id}
                opportunity={opp}
                hasApplied={appliedOppIds.has(opp._id)}
                isStudent={true}
                onViewDetails={(opportunity) => setSelectedOpportunity(opportunity)}
                onApply={(opportunity) => setSelectedOpportunity(opportunity)}
              />
            ))}
          </div>
        )}
      </div>

      {/* Section 2: My Applications */}
      <div
        id="applications"
        className={`p-6 rounded-2xl border transition-all duration-200 scroll-mt-20 ${
          activeSection === "applications"
            ? "bg-[var(--wl-surface)] border-[#FF7900]/50 ring-1 ring-[#FF7900]/30 shadow-orange-950/20 shadow-xl"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--wl-text)]">My Applications & Placement Status</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">
              Track your real-time review stages, interview shortlists, and formal offers
            </p>
          </div>
          <span className="text-xs font-mono font-bold text-[var(--wl-accent-text)] bg-[var(--wl-recessed)] px-3 py-1.5 rounded-lg border border-[var(--wl-border)]">
            {applications.length} Submissions
          </span>
        </div>

        {loadingApplications ? (
          <div className="py-12 text-center text-[var(--wl-text-muted)]">
            <div className="w-6 h-6 border-2 border-[#FF7900] border-t-transparent rounded-full animate-spin mx-auto mb-2" />
            <span className="text-xs text-[var(--wl-text-muted)]">Fetching your submissions...</span>
          </div>
        ) : applications.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)] bg-[var(--wl-recessed)]">
            <p className="font-semibold text-[var(--wl-text)]">No active applications currently submitted.</p>
            <p className="text-[11px] mt-1 text-[var(--wl-text-muted)]">
              Select an opportunity from the list above and click &ldquo;Apply&rdquo; to begin your internship journey.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--wl-border)]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--wl-recessed)] border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                  <th className="py-3 px-3.5">Role &amp; Organization</th>
                  <th className="py-3 px-3.5">Type</th>
                  <th className="py-3 px-3.5">Applied On</th>
                  <th className="py-3 px-3.5">Status</th>
                  <th className="py-3 px-3.5">Resume</th>
                  <th className="py-3 px-3.5 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wl-border)] bg-[var(--wl-surface)]">
                {applications.map((app) => {
                  const opp = app.opportunityId || {};
                  const employer = opp.employerId || {};
                  const isWithdrawn = app.status === "WITHDRAWN";

                  return (
                    <tr key={app._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors">
                      <td className="py-3.5 px-3.5">
                        <div className="font-bold text-[var(--wl-text)]">{opp.title || "Opportunity"}</div>
                        <div className="text-[var(--wl-text-muted)] text-[11px]">
                          {employer.companyName || employer.name || "Partner Organization"}
                        </div>
                      </td>
                      <td className="py-3.5 px-3.5 text-[var(--wl-text-secondary)] font-medium">
                        {opp.type === "APPRENTICESHIP" ? "AEDP Apprenticeship" : opp.type || "Internship"}
                      </td>
                      <td className="py-3.5 px-3.5 text-[var(--wl-text-muted)]">
                        {new Date(app.appliedAt || app.createdAt).toLocaleDateString("en-IN", {
                          day: "numeric",
                          month: "short",
                          year: "numeric"
                        })}
                      </td>
                      <td className="py-3.5 px-3.5">
                        <ApplicationStatusBadge status={app.status} />
                      </td>
                      <td className="py-3.5 px-3.5">
                        {app.resumeId ? (
                          <button
                            type="button"
                            onClick={() => handleDownloadResume(app.resumeId, app.resumeFileName)}
                            className="flex items-center gap-1.5 px-2.5 py-1 text-[11px] text-[var(--wl-accent-text)] hover:text-[var(--wl-text)] bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-teal-500/30 rounded-lg transition-colors font-medium"
                            title={app.resumeFileName}
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 10v6m0 0l-3-3m3 3l3-3m2 8H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            <span className="truncate max-w-[80px]">{app.resumeFileName || "Resume"}</span>
                          </button>
                        ) : (
                          <span className="text-[11px] text-[var(--wl-text-muted)] italic">Not uploaded</span>
                        )}
                      </td>
                      <td className="py-3.5 px-3.5 text-right">
                        {app.status === "APPLIED" ? (
                          <button
                            type="button"
                            onClick={() => handleWithdrawApplication(app._id)}
                            className="px-2.5 py-1 text-xs text-rose-500 hover:text-white hover:bg-rose-500/15 border border-rose-500/30 rounded-lg transition-colors"
                          >
                            Withdraw
                          </button>
                        ) : isWithdrawn ? (
                          <span className="text-[11px] text-[var(--wl-text-subtle)] italic">Withdrawn</span>
                        ) : app.status === "OFFERED" ? (
                          <button
                            type="button"
                            onClick={() => handleViewOffer(app)}
                            className="px-3 py-1.5 text-xs font-bold text-white bg-[#FF7900] hover:bg-[#FF7900]/90 rounded-lg shadow transition-all flex items-center gap-1.5 ml-auto"
                          >
                            <svg className="w-3.5 h-3.5 shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                            </svg>
                            Review Offer
                          </button>
                        ) : app.status === "ACCEPTED" ? (
                          <span className="text-xs font-bold text-emerald-500">Offer Accepted</span>
                        ) : (
                          <span className="text-[11px] text-[var(--wl-text-muted)]">In Screening</span>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 3: Log Work Hours & Attendance (Live Work Hours Module) */}
      <div
        id="hours"
        className={`p-6 rounded-2xl border transition-all duration-200 scroll-mt-20 ${
          activeSection === "hours"
            ? "bg-[var(--wl-surface)] border-[#FF7900]/50 ring-1 ring-[#FF7900]/30 shadow-orange-950/20 shadow-xl"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-6">
          <div>
            <h2 className="text-lg font-bold text-[var(--wl-text)]">Log Work Hours & Attendance</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">
              Submit daily or weekly verified work hours for industrial supervisor endorsement
            </p>
          </div>
          <div className="text-xs font-mono text-[var(--wl-text-secondary)] bg-[var(--wl-recessed)] px-3.5 py-1.5 rounded-xl border border-[var(--wl-border)] shadow-sm">
            Total Logged: <strong className="text-[#FF7900]">{stats.totalLoggedHours}h</strong> (Verified: <strong className="text-[var(--wl-accent-text)]">{stats.verifiedHours}h</strong>)
          </div>
        </div>

        {/* Hour Submission Form */}
        <form onSubmit={handleLogHoursSubmit} className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-5 mb-6 text-xs space-y-4 shadow-md">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Placement Agreement *
              </label>
              <select
                required
                value={hourForm.agreementId}
                onChange={(e) => setHourForm((prev) => ({ ...prev, agreementId: e.target.value }))}
                className="w-full px-3 py-2 bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-lg text-[var(--wl-text)] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]"
              >
                {agreements.length === 0 ? (
                  <option value="">No active agreements</option>
                ) : (
                  <>
                    <option value="">-- Select Placement Agreement --</option>
                    {agreements.map((a) => (
                      <option key={a._id} value={a._id}>
                        {a.employerId?.organisationName || a.employerId?.companyName || a.employerId?.name || "Industry Partner"} — {a.offerId?.opportunityId?.title || "Placement"} ({a.status})
                      </option>
                    ))}
                  </>
                )}
              </select>
            </div>

            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Date Worked *
              </label>
              <input
                type="date"
                required
                max={new Date().toISOString().split("T")[0]}
                value={hourForm.date}
                onChange={(e) => setHourForm((prev) => ({ ...prev, date: e.target.value }))}
                className="w-full px-3 py-2 bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-lg text-[var(--wl-text)] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]"
              />
            </div>

            <div>
              <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
                Hours (Max 24) *
              </label>
              <input
                type="number"
                required
                min="0.5"
                max="24"
                step="0.5"
                value={hourForm.hours}
                onChange={(e) => setHourForm((prev) => ({ ...prev, hours: e.target.value }))}
                className="w-full px-3 py-2 bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-lg text-[var(--wl-text)] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]"
              />
            </div>
          </div>

          <div>
            <label className="block uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-1.5">
              Task Description & Learning Deliverables *
            </label>
            <input
              type="text"
              required
              placeholder="e.g. Implemented REST API endpoint for user profile update and resolved unit test cases."
              value={hourForm.description}
              onChange={(e) => setHourForm((prev) => ({ ...prev, description: e.target.value }))}
              className="w-full px-3.5 py-2 bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-lg text-[var(--wl-text)] placeholder:text-[var(--wl-text-subtle)] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900]"
            />
          </div>

          <div className="flex justify-end pt-2">
            <button
              type="submit"
              disabled={isSubmittingHours || agreements.length === 0}
              className="px-6 py-2.5 bg-[#FF7900] hover:bg-[#FF7900]/90 disabled:opacity-50 text-white font-bold rounded-xl shadow-lg transition-all flex items-center gap-2"
            >
              {isSubmittingHours ? "Logging..." : "Submit Hours"}
            </button>
          </div>
        </form>

        {/* Hour Logs Table */}
        {hourLogs.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)] bg-[var(--wl-recessed)]">
            <p className="font-semibold text-[var(--wl-text)]">No work hours logged yet.</p>
            <p className="text-[11px] mt-1 text-[var(--wl-text-muted)]">
              Submit your first shift using the form above once your agreement is in place.
            </p>
          </div>
        ) : (
          <div className="overflow-x-auto rounded-xl border border-[var(--wl-border)]">
            <table className="w-full text-left text-xs border-collapse">
              <thead>
                <tr className="bg-[var(--wl-recessed)] border-b border-[var(--wl-border)] text-[var(--wl-text-muted)] uppercase tracking-wider text-[11px]">
                  <th className="py-2.5 px-3.5">Date</th>
                  <th className="py-2.5 px-3.5">Hours</th>
                  <th className="py-2.5 px-3.5">Description</th>
                  <th className="py-2.5 px-3.5">Status</th>
                  <th className="py-2.5 px-3.5">Supervisor Verification & Feedback</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--wl-border)] bg-[var(--wl-surface)]">
                {hourLogs.map((log) => (
                  <tr key={log._id} className="hover:bg-[var(--wl-surface-alt)] transition-colors align-top">
                    <td className="py-3 px-3.5 text-[var(--wl-text-secondary)] whitespace-nowrap">
                      {new Date(log.date).toLocaleDateString()}
                    </td>
                    <td className="py-3 px-3.5 font-bold text-[var(--wl-text)] whitespace-nowrap">
                      {log.hours} hrs
                    </td>
                    <td className="py-3 px-3.5 text-[var(--wl-text-muted)] max-w-xs break-words">
                      {log.description || "Shift work"}
                    </td>
                    <td className="py-3 px-3.5 whitespace-nowrap">
                      <div className="flex flex-col items-start gap-1">
                        <span
                          className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                            log.status === "VERIFIED"
                              ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                              : log.status === "REJECTED"
                              ? "bg-rose-500/15 text-rose-500 border border-rose-500/30"
                              : "bg-[#FF7900]/12 text-[var(--wl-accent-text)] border border-[#FF7900]/40"
                          }`}
                        >
                          {log.status}
                        </span>
                        {log.isTest && (
                          <span className="px-2 py-0.5 rounded text-[9px] font-bold bg-amber-500/15 text-amber-500 border border-amber-500/30 uppercase tracking-wider inline-flex items-center gap-1">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-400"></span>
                            QA Test Data
                          </span>
                        )}
                      </div>
                    </td>
                    <td className="py-3 px-3.5 min-w-[220px]">
                      {log.status === "VERIFIED" ? (
                        log.verification ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 font-medium text-[var(--wl-text-secondary)]">
                              <svg className="w-3.5 h-3.5 text-emerald-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                              </svg>
                              <span>{log.verification.supervisor?.name ? `Prof. ${log.verification.supervisor.name.replace(/^Prof\.\s*/i, "")}` : "Supervisor"}</span>
                              {log.verification.supervisor?.role && (
                                <span className="text-[9px] text-[var(--wl-text-muted)] font-normal">
                                  ({log.verification.supervisor.role === "FACULTY_SUPERVISOR" ? "Faculty" : log.verification.supervisor.role})
                                </span>
                              )}
                            </div>
                            <div className="text-[10px] text-[var(--wl-text-muted)] flex items-center gap-1">
                              <span>Verified:</span>
                              <span className="text-[var(--wl-text-secondary)]">{new Date(log.verification.verifiedAt).toLocaleDateString()}</span>
                              <span>at</span>
                              <span className="text-[var(--wl-text-secondary)]">{new Date(log.verification.verifiedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            {log.verification.remarks ? (
                              <div className="text-[11px] text-emerald-500/90 italic bg-emerald-500/15 p-2 rounded-lg border border-emerald-900/50 break-words mt-1">
                                "{log.verification.remarks}"
                              </div>
                            ) : null}
                          </div>
                        ) : (
                          <div className="text-[11px] text-[var(--wl-text-muted)] italic">
                            Verified by supervisor
                          </div>
                        )
                      ) : log.status === "REJECTED" ? (
                        log.verification ? (
                          <div className="space-y-1">
                            <div className="flex items-center gap-1.5 font-semibold text-rose-500">
                              <svg className="w-3.5 h-3.5 text-rose-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                              </svg>
                              <span>{log.verification.supervisor?.name ? `Prof. ${log.verification.supervisor.name.replace(/^Prof\.\s*/i, "")}` : "Supervisor"}</span>
                            </div>
                            <div className="text-[10px] text-[var(--wl-text-muted)] flex items-center gap-1">
                              <span>Reviewed:</span>
                              <span className="text-[var(--wl-text-secondary)]">{new Date(log.verification.verifiedAt).toLocaleDateString()}</span>
                              <span>at</span>
                              <span className="text-[var(--wl-text-secondary)]">{new Date(log.verification.verifiedAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
                            </div>
                            <div className="text-[11px] text-rose-500 bg-rose-500/15 p-2 rounded-lg border border-rose-500/30 break-words mt-1">
                              <span className="font-bold text-[10px] uppercase text-rose-500 block tracking-wider">Rejection Reason:</span>
                              {log.verification.remarks || "No rejection remarks provided."}
                            </div>
                          </div>
                        ) : (
                          <div className="text-[11px] text-rose-500 italic">
                            Entry rejected by supervisor
                          </div>
                        )
                      ) : log.status === "SUBMITTED" ? (
                        <div className="flex items-center gap-1.5 text-xs text-amber-500/80 italic py-1">
                          <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse"></span>
                          <span>Awaiting supervisor review</span>
                        </div>
                      ) : (
                        <span className="text-xs text-[var(--wl-text-subtle)] italic">Draft (Not submitted)</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Section 4: NEP Academic Credit Mapping (Live Credit Module) */}
      <div
        id="credits"
        className={`p-6 rounded-2xl border transition-all duration-200 scroll-mt-20 ${
          activeSection === "credits"
            ? "bg-[var(--wl-surface)] border-[#FF7900]/50 ring-1 ring-[#FF7900]/30 shadow-orange-950/20 shadow-xl"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--wl-text)]">NEP Academic Credit Mapping</h2>
            <p className="text-xs text-[var(--wl-text-muted)]">
              Conversion of verified industrial training hours into university course credits
            </p>
          </div>
          <div className="flex items-center gap-3">
            <span className="text-xs font-mono text-[var(--wl-text-secondary)] bg-[var(--wl-recessed)] px-3.5 py-1.5 rounded-xl border border-[var(--wl-border)] shadow-sm">
              Verified: <strong className="text-[var(--wl-accent-text)]">{stats.verifiedHours}h</strong> / Total Logged: <strong className="text-[#FF7900]">{stats.totalLoggedHours}h</strong>
            </span>
            <span className="text-xs font-bold px-3 py-1.5 bg-[#FF7900]/12 text-[var(--wl-accent-text)] border border-[#FF7900]/40 rounded-xl shadow-sm">
              {stats.creditsEarned} Credits Awarded
            </span>
          </div>
        </div>

        {/* 4 NEP Credit Tiers */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 mb-6">
          {[
            {
              tier: "Tier 1",
              minHours: 60,
              credits: 2,
              title: "2 NEP Credits",
              desc: "Short-term summer/winter introductory internship"
            },
            {
              tier: "Tier 2",
              minHours: 120,
              credits: 4,
              title: "4 NEP Credits",
              desc: "Standard semester industrial internship requirement"
            },
            {
              tier: "Tier 3",
              minHours: 240,
              credits: 8,
              title: "8 NEP Credits",
              desc: "Intensive AEDP Apprenticeship track (NAPS aligned)"
            },
            {
              tier: "Tier 4",
              minHours: 360,
              credits: 12,
              title: "12 NEP Credits",
              desc: "Comprehensive full-year industrial apprenticeship"
            }
          ].map((t) => {
            const mapping =
              creditMappings.find((m) => m.minHours === t.minHours && m.credits === t.credits) ||
              creditMappings.find((m) => m.credits === t.credits);
            const mappingId = mapping?._id;
            const existingClaim = creditSummary?.approvals?.find(
              (a) =>
                (mappingId && (a.creditMappingId?._id === mappingId || a.creditMappingId === mappingId)) ||
                a.credits === t.credits
            );
            const isApproved = existingClaim?.status === "APPROVED";
            const isPending = existingClaim?.status === "PENDING";
            const isEligible = stats.verifiedHours >= t.minHours;

            return (
              <div key={t.tier} className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] hover:border-[#FF7900]/40 rounded-xl p-4.5 flex flex-col justify-between shadow-md transition-all">
                <div>
                  <div className="flex justify-between items-center">
                    <span className="text-[11px] text-[var(--wl-text-muted)] uppercase font-bold tracking-wider">{t.tier}: {t.minHours}h</span>
                    {isApproved && (
                      <span className="text-[10px] font-bold text-emerald-500 bg-emerald-500/15 px-2 py-0.5 rounded border border-emerald-500/30">
                        Awarded ✓
                      </span>
                    )}
                    {isPending && (
                      <span className="text-[10px] font-bold text-[var(--wl-accent-text)] bg-[#FF7900]/12 px-2 py-0.5 rounded border border-[#FF7900]/40">
                        In Review
                      </span>
                    )}
                  </div>
                  <p className="text-lg font-extrabold text-[var(--wl-text)] mt-1.5">{t.title}</p>
                  <p className="text-xs text-[var(--wl-text-muted)] mt-1">{t.desc}</p>
                </div>

                <div className="mt-4">
                  <div className="flex justify-between text-[11px] text-[var(--wl-text-muted)] mb-1.5 font-medium">
                    <span>Progress</span>
                    <span className={isEligible ? "text-[var(--wl-accent-text)] font-bold" : "text-[var(--wl-text-secondary)]"}>
                      {Math.min(stats.verifiedHours, t.minHours)} / {t.minHours}h
                    </span>
                  </div>
                  <div className="w-full h-2 bg-[var(--wl-surface)] rounded-full overflow-hidden mb-3 border border-[var(--wl-border)]">
                    <div
                      className={`h-full transition-all duration-300 ${isEligible ? "bg-emerald-500" : "bg-[#FF7900]"}`}
                      style={{ width: `${Math.min(100, Math.round((stats.verifiedHours / t.minHours) * 100))}%` }}
                    />
                  </div>

                  {isApproved ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 text-xs font-bold bg-emerald-500/15 text-emerald-500 border border-emerald-500/30 rounded-xl cursor-default"
                    >
                      Credits Endorsed
                    </button>
                  ) : isPending ? (
                    <button
                      type="button"
                      disabled
                      className="w-full py-2 text-xs font-bold bg-[#FF7900]/12 text-[var(--wl-accent-text)] border border-[#FF7900]/40 rounded-xl cursor-default"
                    >
                      Awaiting Faculty Approval
                    </button>
                  ) : (
                    <button
                      type="button"
                      disabled={isClaimingCredit || !isEligible || !mappingId}
                      onClick={() => handleClaimCredit(mappingId)}
                      className="w-full py-2 text-xs font-bold bg-[#FF7900] hover:bg-[#FF7900]/90 disabled:opacity-40 text-white rounded-xl shadow transition-all disabled:cursor-not-allowed"
                    >
                      {isEligible ? `Claim ${t.credits} Credits` : `Need ${t.minHours} Verified Hrs`}
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Existing Credit Claims */}
        {creditSummary?.approvals && creditSummary.approvals.length > 0 && (
          <div className="border-t border-[var(--wl-border)] pt-4">
            <h4 className="text-xs uppercase font-bold text-[var(--wl-text-muted)] tracking-wider mb-2">
              Credit Endorsement History
            </h4>
            <div className="space-y-2">
              {creditSummary.approvals.map((claim) => (
                <div key={claim._id} className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-3.5 text-xs flex flex-col sm:flex-row justify-between items-start sm:items-center gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-bold text-[var(--wl-text)]">{claim.credits} NEP Credits</span>
                      <span className="text-[11px] text-[var(--wl-text-muted)] font-mono">
                        ({claim.creditMappingId?.name || "NEP Academic Scheme"})
                      </span>
                    </div>
                    <span className="text-[var(--wl-text-muted)] block text-[11px] mt-0.5">
                      {claim.status === "APPROVED"
                        ? `Approved by ${claim.approvedBy?.name || "Faculty Mentor"}`
                        : claim.status === "REJECTED"
                        ? `Reviewed by ${claim.approvedBy?.name || "Faculty Mentor"}`
                        : "Submitted for faculty supervisor review"}
                    </span>
                    {claim.remarks && (
                      <p className={`text-[11px] mt-1 italic ${claim.status === "REJECTED" ? "text-rose-500" : "text-[var(--wl-text-secondary)]"}`}>
                        &ldquo;{claim.remarks}&rdquo;
                      </p>
                    )}
                  </div>
                  <span
                    className={`px-2.5 py-0.5 rounded-full text-[10px] font-bold ${
                      claim.status === "APPROVED"
                        ? "bg-emerald-500/15 text-emerald-500 border border-emerald-500/30"
                        : claim.status === "REJECTED"
                        ? "bg-rose-500/15 text-rose-500 border border-rose-500/30"
                        : "bg-[#FF7900]/12 text-[var(--wl-accent-text)] border border-[#FF7900]/40"
                    }`}
                  >
                    {claim.status}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* Section 5: Evaluations (Live Performance Assessments) */}
      <div
        id="evaluations"
        className={`p-6 rounded-2xl border transition-all duration-200 scroll-mt-20 ${
          activeSection === "evaluations"
            ? "bg-[var(--wl-surface)] border-[#FF7900]/50 ring-1 ring-[#FF7900]/30 shadow-orange-950/20 shadow-xl"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <h2 className="text-lg font-bold text-[var(--wl-text)] mb-1">Supervisor Performance Evaluations</h2>
        <p className="text-xs text-[var(--wl-text-muted)] mb-4">Official workplace assessment rubrics submitted by your industry mentor</p>
        {evaluations.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)] bg-[var(--wl-recessed)]">
            <p className="font-semibold text-[var(--wl-text)]">No evaluations submitted yet.</p>
            <p className="text-[11px] mt-1 text-[var(--wl-text-muted)]">
              Evaluations will be recorded by your industry supervisor during mid-term and final reviews.
            </p>
          </div>
        ) : (
          <div className="space-y-3">
            {evaluations.map((ev) => (
              <div key={ev._id} className="bg-[var(--wl-recessed)] border border-[var(--wl-border)] rounded-xl p-4.5 text-xs shadow-md">
                <div className="flex justify-between items-center mb-2">
                  <span className="font-bold text-[var(--wl-text)] text-sm">
                    Score: <strong className="text-[var(--wl-accent-text)] text-base">{ev.score}/100</strong>
                  </span>
                  <span className="text-[var(--wl-text-muted)] text-[11px]">
                    Evaluator: {ev.evaluatorId?.name || "Supervisor"}
                  </span>
                </div>
                {ev.remarks && (
                  <p className="text-[var(--wl-text-secondary)] bg-[var(--wl-surface)] p-3 rounded-lg border border-[var(--wl-border)]">
                    &ldquo;{ev.remarks}&rdquo;
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Section 6: My Certificates (Official Verification & PDF Download) */}
      <div
        id="certificates"
        className={`p-6 rounded-2xl border transition-all duration-200 scroll-mt-20 ${
          activeSection === "certificates"
            ? "bg-[var(--wl-surface)] border-[#FF7900]/50 ring-1 ring-[#FF7900]/30 shadow-orange-950/20 shadow-xl"
            : "bg-[var(--wl-surface)] border-[var(--wl-border)]"
        }`}
      >
        <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-2 mb-4">
          <div>
            <h2 className="text-lg font-bold text-[var(--wl-text)] flex items-center gap-2">
              <span>My Official Certificates</span>
              <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-[#FF7900]/12 text-[var(--wl-accent-text)] border border-[#FF7900]/40">
                {certificates.length} Issued
              </span>
            </h2>
            <p className="text-xs text-[var(--wl-text-muted)] mt-0.5">
              Verified certificates of internship completion with digital verification QR codes
            </p>
          </div>
        </div>

        {certificates.length === 0 ? (
          <div className="p-8 text-center border border-dashed border-[var(--wl-border)] rounded-xl text-xs text-[var(--wl-text-muted)] bg-[var(--wl-recessed)]">
            <div className="w-12 h-12 rounded-full bg-[var(--wl-recessed)] border border-[var(--wl-border)] flex items-center justify-center mx-auto mb-3 text-teal-500">
              <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M9 12l2 2 4-4M7.835 4.697a3.42 3.42 0 001.946-.806 3.42 3.42 0 014.438 0 3.42 3.42 0 001.946.806 3.42 3.42 0 013.138 3.138 3.42 3.42 0 00.806 1.946 3.42 3.42 0 010 4.438 3.42 3.42 0 00-.806 1.946 3.42 3.42 0 01-3.138 3.138 3.42 3.42 0 00-1.946.806 3.42 3.42 0 01-4.438 0 3.42 3.42 0 00-1.946-.806 3.42 3.42 0 01-3.138-3.138z" />
              </svg>
            </div>
            <p className="font-semibold text-[var(--wl-text)]">No Certificate Issued Yet</p>
            <p className="text-[11px] mt-1 text-[var(--wl-text-muted)] max-w-md mx-auto">
              Your official Certificate of Internship Completion will become available here once your tripartite agreement is executed, minimum 60 working hours are verified, and your supervisor submits the final evaluation.
            </p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {certificates.map((cert) => {
              const meta = cert.metadata || {};
              return (
                <div
                  key={cert._id}
                  className="p-5 rounded-xl bg-[var(--wl-recessed)] border border-[var(--wl-border)] hover:border-[#FF7900]/50 transition-all flex flex-col justify-between shadow-lg"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="font-mono text-xs font-bold text-[var(--wl-accent-text)] bg-[var(--wl-surface)] px-2.5 py-1 rounded-lg border border-[var(--wl-border)]">
                        {cert.certificateNumber}
                      </span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-emerald-500/15 text-emerald-500 border border-emerald-500/30">
                        {cert.status}
                      </span>
                    </div>

                    <h3 className="text-base font-bold text-[var(--wl-text)] mt-2">
                      {meta.internshipTitle || "Internship Program"}
                    </h3>
                    <p className="text-xs text-[var(--wl-accent-text)] font-medium">
                      {meta.employerName || "Industry Partner"}
                    </p>

                    <div className="grid grid-cols-3 gap-2 mt-4 pt-3 border-t border-[var(--wl-border)] text-center">
                      <div>
                        <span className="text-[10px] uppercase text-[var(--wl-text-muted)] block">Hours</span>
                        <span className="text-sm font-bold text-[var(--wl-text)]">{meta.totalHoursVerified || 0} hrs</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-[var(--wl-text-muted)] block">Credits</span>
                        <span className="text-sm font-bold text-[#FF7900]">{meta.creditsEarned || 0} Cr</span>
                      </div>
                      <div>
                        <span className="text-[10px] uppercase text-[var(--wl-text-muted)] block">Rating</span>
                        <span className="text-sm font-bold text-[var(--wl-accent-text)]">{meta.evaluationScore > 0 ? `${meta.evaluationScore}/100` : "Pass"}</span>
                      </div>
                    </div>

                    <p className="text-[11px] text-[var(--wl-text-muted)] mt-3">
                      Issued On: <span className="text-[var(--wl-text-secondary)] font-medium">{new Date(cert.issuedAt || cert.createdAt).toLocaleDateString()}</span>
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 mt-4 pt-3 border-t border-[var(--wl-border)]">
                    <button
                      type="button"
                      onClick={() => handleDownloadCertificate(cert.certificateNumber)}
                      className="flex-1 px-3.5 py-2.5 rounded-xl bg-[#FF7900] hover:bg-[#FF7900]/90 text-white text-xs font-bold transition flex items-center justify-center gap-1.5 shadow-lg"
                    >
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
                      </svg>
                      Download PDF
                    </button>

                    <a
                      href={`/verify-certificate/${cert.certificateNumber}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="px-3 py-2.5 rounded-xl bg-[var(--wl-surface)] hover:bg-[var(--wl-surface-alt)] border border-teal-500/30 text-xs font-semibold text-[var(--wl-accent-text)] hover:text-[var(--wl-text)] transition"
                    >
                      Verify
                    </a>

                    <button
                      type="button"
                      onClick={() => setQrModal(cert)}
                      className="px-2.5 py-2.5 rounded-xl bg-[var(--wl-surface)] hover:bg-[var(--wl-surface-alt)] border border-[#FF7900]/30 text-[var(--wl-accent-text)] hover:text-[var(--wl-text)] transition text-xs font-medium"
                      title="View QR Code Details"
                    >
                      QR Code
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Opportunity Details & Application Modal */}
      {selectedOpportunity && (
        <OpportunityDetailsModal
          opportunity={selectedOpportunity}
          hasApplied={appliedOppIds.has(selectedOpportunity._id)}
          isStudent={true}
          isSubmitting={isSubmittingApp}
          onClose={() => setSelectedOpportunity(null)}
          onApplySubmit={handleApplySubmit}
        />
      )}

      {/* Offer Review Modal */}
      {offerModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="relative w-full max-w-lg bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl shadow-2xl overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between px-6 py-4 border-b border-[var(--wl-border)] bg-[var(--wl-surface)]">
              <div className="flex items-center gap-3">
                <div className="w-9 h-9 rounded-xl bg-[#FF7900]/12 border border-[#FF7900]/40 flex items-center justify-center">
                  <svg className="w-5 h-5 text-[#FF7900]" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
                  </svg>
                </div>
                <div>
                  <h2 className="text-base font-bold text-[var(--wl-text)]">Placement Offer</h2>
                  <p className="text-[11px] text-[var(--wl-text-muted)]">Review the terms before accepting or declining</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setOfferModal(null)}
                disabled={offerActionLoading}
                className="text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition-colors p-1"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Body */}
            <div className="px-6 py-5 space-y-5">
              {offerLoading ? (
                <div className="py-10 flex flex-col items-center gap-3 text-[var(--wl-text-muted)]">
                  <div className="w-7 h-7 border-2 border-[#FF7900] border-t-transparent rounded-full animate-spin" />
                  <span className="text-xs text-[var(--wl-text-muted)]">Loading offer details…</span>
                </div>
              ) : !offerModal.offer ? (
                <div className="py-8 text-center text-sm text-[var(--wl-text-muted)]">
                  No offer document found for this application.
                </div>
              ) : (
                <>
                  {/* Status badge */}
                  {offerModal.offer.status !== "PENDING" && (
                    <div className={`px-3 py-2 rounded-lg text-xs font-semibold text-center border ${
                      offerModal.offer.status === "ACCEPTED"
                        ? "bg-emerald-500/15 border-emerald-500/30 text-emerald-500"
                        : "bg-rose-500/15 border-rose-500/30 text-rose-500"
                    }`}>
                      This offer has already been {offerModal.offer.status === "ACCEPTED" ? "accepted" : "declined"}.
                    </div>
                  )}

                  {/* Offer detail rows */}
                  <dl className="space-y-3 text-sm">
                    {[
                      {
                        label: "Position",
                        value: offerModal.application?.opportunityId?.title || "—"
                      },
                      {
                        label: "Organization",
                        value:
                          offerModal.application?.opportunityId?.employerId?.organisationName ||
                          offerModal.application?.opportunityId?.employerId?.companyName ||
                          offerModal.application?.opportunityId?.employerId?.name ||
                          "—"
                      },
                      {
                        label: "Type",
                        value: offerModal.application?.opportunityId?.type || "Internship"
                      },
                      {
                        label: "Stipend",
                        value: offerModal.offer.stipend?.amount
                          ? `₹${offerModal.offer.stipend.amount.toLocaleString("en-IN")} / ${offerModal.offer.stipend.period?.toLowerCase() || "month"}`
                          : "Unpaid / Not specified"
                      },
                      {
                        label: "Duration",
                        value: offerModal.application?.opportunityId?.duration || "—"
                      },
                      {
                        label: "Offer Date",
                        value: offerModal.offer.offeredAt
                          ? new Date(offerModal.offer.offeredAt).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "long",
                              year: "numeric"
                            })
                          : "—"
                      },
                      offerModal.offer.validUntil
                        ? {
                            label: "Valid Until",
                            value: new Date(offerModal.offer.validUntil).toLocaleDateString("en-IN", {
                              day: "numeric",
                              month: "long",
                              year: "numeric"
                            })
                          }
                        : null
                    ]
                      .filter(Boolean)
                      .map(({ label, value }) => (
                        <div key={label} className="flex justify-between gap-4 border-b border-[var(--wl-border)] pb-2 last:border-0 last:pb-0">
                          <dt className="text-[var(--wl-text-muted)] text-xs uppercase tracking-wider font-semibold w-28 shrink-0">{label}</dt>
                          <dd className="text-[var(--wl-text)] text-right font-medium">{value}</dd>
                        </div>
                      ))}
                  </dl>

                  {/* Info note */}
                  {offerModal.offer.status === "PENDING" && (
                    <p className="text-[11px] text-[var(--wl-accent-text)] bg-[#FF7900]/12 border border-[#FF7900]/40 rounded-xl px-3.5 py-2.5">
                      Accepting this offer will initiate a tripartite placement agreement between you, the employer, and the institution.
                    </p>
                  )}
                </>
              )}
            </div>

            {/* Footer actions */}
            {!offerLoading && offerModal.offer && offerModal.offer.status === "PENDING" && (
              <div className="px-6 py-4 border-t border-[var(--wl-border)] flex flex-col sm:flex-row gap-3 justify-end">
                <button
                  type="button"
                  onClick={() => handleDeclineOffer(offerModal.application._id)}
                  disabled={offerActionLoading}
                  className="px-4 py-2 text-xs font-semibold text-rose-500 hover:text-white bg-rose-500/15 hover:bg-rose-500/15 border border-rose-500/30 rounded-xl transition-colors disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  {offerActionLoading ? (
                    <span className="w-4 h-4 border-2 border-rose-400 border-t-transparent rounded-full animate-spin inline-block" />
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                    </svg>
                  )}
                  Decline Offer
                </button>
                <button
                  type="button"
                  onClick={() => handleAcceptOffer(offerModal.application._id)}
                  disabled={offerActionLoading}
                  className="px-5 py-2 text-xs font-bold text-white bg-[#FF7900] hover:bg-[#FF7900]/90 rounded-xl shadow-lg transition-all disabled:opacity-50 disabled:cursor-not-allowed flex items-center justify-center gap-1.5"
                >
                  {offerActionLoading ? (
                    <span className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin inline-block" />
                  ) : (
                    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
                    </svg>
                  )}
                  Accept Offer
                </button>
              </div>
            )}
          </div>
        </div>
      )}

      {/* QR Code Verification Modal */}
      {qrModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm">
          <div className="relative w-full max-w-sm bg-[var(--wl-surface)] border border-[var(--wl-border)] rounded-2xl p-6 shadow-2xl text-center">
            <button
              type="button"
              onClick={() => setQrModal(null)}
              className="absolute top-4 right-4 text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition"
              aria-label="Close"
            >
              ✕
            </button>

            <span className="text-[10px] font-bold uppercase tracking-widest text-[var(--wl-accent-text)] block mb-1">
              DIGITAL VERIFICATION QR
            </span>
            <h3 className="text-base font-extrabold text-[var(--wl-text)] mb-1">
              {qrModal.metadata?.internshipTitle || "Internship Certificate"}
            </h3>
            <p className="text-xs font-mono text-teal-500 mb-4">
              {qrModal.certificateNumber}
            </p>

            {/* QR Code render container */}
            <div className="p-4 bg-white rounded-xl inline-block shadow-inner mx-auto mb-4">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={`https://api.qrserver.com/v1/create-qr-code/?size=160x160&data=${encodeURIComponent(
                  qrModal.metadata?.verificationUrl || `http://localhost:3000/verify-certificate/${qrModal.certificateNumber}`
                )}`}
                alt={`QR Code for ${qrModal.certificateNumber}`}
                width={160}
                height={160}
                className="block mx-auto"
              />
            </div>

            <p className="text-[11px] text-[var(--wl-text-muted)] mb-4">
              Anyone scanning this code can instantly verify this credential on the WorkLedger public registry.
            </p>

            <div className="flex gap-2 justify-center">
              <a
                href={`/verify-certificate/${qrModal.certificateNumber}`}
                target="_blank"
                rel="noopener noreferrer"
                className="px-4 py-2.5 rounded-xl bg-[#FF7900] hover:bg-[#FF7900]/90 text-white text-xs font-bold transition flex items-center gap-1.5 shadow-lg"
              >
                Open Verification Page ↗
              </a>
              <button
                type="button"
                onClick={() => setQrModal(null)}
                className="px-4 py-2.5 rounded-xl bg-[var(--wl-recessed)] hover:bg-[var(--wl-surface-alt)] border border-[var(--wl-border)] text-xs font-semibold text-[var(--wl-text-muted)] hover:text-[var(--wl-text)] transition"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

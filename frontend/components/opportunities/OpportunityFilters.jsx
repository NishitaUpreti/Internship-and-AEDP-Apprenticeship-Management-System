"use client";

import React from "react";

export default function OpportunityFilters({
  filters,
  onChange,
  onReset,
  totalResults = 0
}) {
  return (
    <div className="bg-[#171717] border border-[#303030] rounded-2xl p-5 mb-6 text-[#F5F5F5] shadow-md">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {/* Search */}
        <div className="sm:col-span-2">
          <label className="block text-xs font-semibold text-[#A1A1A1] uppercase tracking-wider mb-1.5">
            Search Role or Skills
          </label>
          <div className="relative">
            <svg
              className="w-4 h-4 text-[#707070] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z"
              />
            </svg>
            <input
              type="text"
              value={filters.search || ""}
              onChange={(e) => onChange("search", e.target.value)}
              placeholder="e.g. React, Data Analyst, AEDP..."
              className="w-full pl-10 pr-4 py-2.5 bg-[#111111] border border-[#303030] hover:border-[#404040] rounded-xl text-sm text-[#F5F5F5] placeholder-[#707070] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition-colors"
            />
          </div>
        </div>

        {/* Opportunity Type */}
        <div>
          <label className="block text-xs font-semibold text-[#A1A1A1] uppercase tracking-wider mb-1.5">
            Type
          </label>
          <select
            value={filters.type || "ALL"}
            onChange={(e) => onChange("type", e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#111111] border border-[#303030] hover:border-[#404040] rounded-xl text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition-colors"
          >
            <option value="ALL">All Opportunities</option>
            <option value="INTERNSHIP">Internship</option>
            <option value="APPRENTICESHIP">AEDP Apprenticeship</option>
            <option value="COOP">Co-Op</option>
          </select>
        </div>

        {/* Location Type */}
        <div>
          <label className="block text-xs font-semibold text-[#A1A1A1] uppercase tracking-wider mb-1.5">
            Work Mode
          </label>
          <select
            value={filters.locationType || "ALL"}
            onChange={(e) => onChange("locationType", e.target.value)}
            className="w-full px-3.5 py-2.5 bg-[#111111] border border-[#303030] hover:border-[#404040] rounded-xl text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition-colors"
          >
            <option value="ALL">All Modes</option>
            <option value="ON_SITE">On-site</option>
            <option value="HYBRID">Hybrid</option>
            <option value="REMOTE">Remote</option>
          </select>
        </div>
      </div>

      {/* Second Row: City + Sort Order + Reset */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mt-4 pt-4 border-t border-[#303030] items-center">
        <div>
          <label className="block text-xs font-semibold text-[#A1A1A1] uppercase tracking-wider mb-1.5">
            City / Location
          </label>
          <input
            type="text"
            value={filters.location || ""}
            onChange={(e) => onChange("location", e.target.value)}
            placeholder="e.g. Pune, Bangalore, Delhi..."
            className="w-full px-3.5 py-2 bg-[#111111] border border-[#303030] hover:border-[#404040] rounded-xl text-sm text-[#F5F5F5] placeholder-[#707070] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition-colors"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#A1A1A1] uppercase tracking-wider mb-1.5">
            Sort By
          </label>
          <select
            value={filters.sort || "newest"}
            onChange={(e) => onChange("sort", e.target.value)}
            className="w-full px-3.5 py-2 bg-[#111111] border border-[#303030] hover:border-[#404040] rounded-xl text-sm text-[#F5F5F5] focus:outline-none focus:border-[#FF7900] focus:ring-1 focus:ring-[#FF7900] transition-colors"
          >
            <option value="newest">Newest First</option>
            <option value="deadline_asc">Deadline: Soonest First</option>
            <option value="stipend_desc">Highest Stipend</option>
          </select>
        </div>

        <div className="flex items-end justify-between sm:justify-end gap-3 pt-4 sm:pt-0">
          <span className="text-xs font-medium text-[#A1A1A1]">
            Found <strong className="text-[#FF7900] font-bold">{totalResults}</strong> listings
          </span>
          <button
            type="button"
            onClick={onReset}
            className="px-4 py-2 text-xs font-semibold text-[#FF7900] hover:text-white bg-[#FF7900]/10 hover:bg-[#FF7900] border border-[#FF7900]/30 rounded-xl transition-all cursor-pointer shadow-sm"
          >
            Reset Filters
          </button>
        </div>
      </div>
    </div>
  );
}

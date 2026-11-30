import Link from "next/link";
import Navbar from "./components/Navbar";
import WorkLedgerLogo, { WorkLedgerIcon } from "./components/WorkLedgerLogo";

export const metadata = {
  title: "WorkLedger | Verified Work. Earned Credit.",
  description:
    "Connecting students, universities and industry through verified workplace learning. National Education Policy (NEP) aligned internship and academic credit management.",
};

export default function Home() {
  const roles = [
    { title: "Student Portal", href: "/student", desc: "Browse opportunities, submit weekly work logs, and track academic credits.", role: "STUDENT" },
    { title: "Employer Portal", href: "/employer", desc: "Publish postings, review candidate applications, and coordinate internships.", role: "EMPLOYER_ADMIN" },
    { title: "Industry Supervisor", href: "/supervisor", desc: "Validate intern attendance, approve hour logs, and complete evaluations.", role: "INDUSTRY_SUPERVISOR" },
    { title: "Faculty Supervisor", href: "/faculty", desc: "Monitor academic progress, approve credit conversions, and oversee MOUs.", role: "FACULTY_SUPERVISOR" },
    { title: "Coordinator Portal", href: "/coordinator", desc: "Department placements, supervisor allocation, and institutional compliance.", role: "INTERNSHIP_COORDINATOR" },
    { title: "Executive / Admin", href: "/admin", desc: "Institutional oversight, NEP audits, user directory, and platform controls.", role: "ADMIN / HOD / DEAN" },
  ];

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#F5F5F5] flex flex-col">
      <Navbar />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 max-w-6xl mx-auto w-full">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#FF7900]/10 border border-[#FF7900]/30 text-[#FF7900] text-xs font-semibold mb-6">
            <span className="w-2 h-2 rounded-full bg-[#FF7900] animate-pulse"></span>
            NEP-Aligned Credit Mapping Architecture
          </div>

          <div className="flex justify-center mb-4">
            <WorkLedgerLogo variant="full" size="xl" showTagline={true} showSubtitle={true} />
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-[#F5F5F5] mb-4 mt-6">
            Connecting Students, Universities &amp; Industry
          </h1>
          <p className="text-sm sm:text-base text-[#A1A1A1] leading-relaxed mb-8 max-w-2xl mx-auto">
            A unified multi-role operating system connecting students, accredited employers, industry supervisors, and faculty mentors with verified workplace learning, automated hour tracking, and academic credit mapping.
          </p>

          <div className="flex flex-wrap gap-3 justify-center mb-8">
            <Link
              href="/signup"
              className="px-6 py-3 rounded-xl bg-[#FF7900] hover:bg-[#FF8C24] text-white font-semibold text-sm shadow-lg shadow-[#FF7900]/20 transition"
            >
              Get Started (Sign Up)
            </Link>
            <Link
              href="/login"
              className="px-6 py-3 rounded-xl bg-[#171717] hover:bg-[#202020] border border-[#303030] text-[#F5F5F5] font-semibold text-sm transition"
            >
              Sign In to Your Portal
            </Link>
          </div>
        </div>

        {/* Six Role Portals Grid */}
        <div className="w-full">
          <div className="text-center mb-6">
            <h2 className="text-lg font-bold text-[#F5F5F5]">Role-Based Workspaces</h2>
            <p className="text-xs text-[#A1A1A1]">Select your authorized workspace to proceed to your role dashboard</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group p-5 rounded-2xl bg-[#171717] border border-[#303030] hover:border-[#FF7900]/60 hover:bg-[#202020] transition-all flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#111111] text-[#A1A1A1] border border-[#303030]">
                      {item.role}
                    </span>
                    <span className="text-[#FF7900] group-hover:translate-x-1 transition-transform">
                      →
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-[#F5F5F5] group-hover:text-[#FF7900] transition-colors mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#A1A1A1] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>

      <footer className="border-t border-[#303030] py-6 text-center text-xs text-[#707070] bg-[#0A0A0A]">
        WorkLedger © 2026. Verified Work. Earned Credit. All rights reserved.
      </footer>
    </div>
  );
}

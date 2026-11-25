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
    <div className="min-h-screen bg-[#101D2C] text-gray-100 flex flex-col">
      <Navbar />

      <main className="flex-1 flex flex-col items-center justify-center px-4 sm:px-6 py-12 max-w-6xl mx-auto w-full">
        {/* Hero Section */}
        <div className="text-center max-w-3xl mb-12">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#16A99C]/15 border border-[#16A99C]/30 text-[#55D6D0] text-xs font-semibold mb-6">
            <span className="w-2 h-2 rounded-full bg-[#55D6D0] animate-ping"></span>
            NEP-Aligned Credit Mapping Architecture
          </div>

          <div className="flex justify-center mb-4">
            <WorkLedgerLogo variant="full" size="xl" showTagline={true} showSubtitle={true} />
          </div>

          <h1 className="text-2xl sm:text-4xl font-extrabold tracking-tight text-white mb-4 mt-6">
            Connecting Students, Universities &amp; Industry
          </h1>
          <p className="text-sm sm:text-base text-[#A8BBCB] leading-relaxed mb-8 max-w-2xl mx-auto">
            A unified multi-role operating system connecting students, accredited employers, industry supervisors, and faculty mentors with verified workplace learning, automated hour tracking, and academic credit mapping.
          </p>

          <div className="flex flex-wrap gap-3 justify-center mb-8">
            <Link
              href="/signup"
              className="px-6 py-3 rounded-xl bg-gradient-to-r from-orange-600 to-amber-600 hover:from-orange-500 hover:to-amber-500 text-white font-semibold text-sm shadow-lg shadow-orange-600/20 transition"
            >
              Get Started (Sign Up)
            </Link>
            <Link
              href="/login"
              className="px-6 py-3 rounded-xl bg-[#18232F] hover:bg-[#202e3e] border border-[#293746] text-gray-200 font-semibold text-sm transition"
            >
              Sign In to Your Portal
            </Link>
          </div>
        </div>

        {/* Six Role Portals Grid */}
        <div className="w-full">
          <div className="text-center mb-6">
            <h2 className="text-lg font-bold text-white">Role-Based Workspaces</h2>
            <p className="text-xs text-[#A8BBCB]">Select your authorized workspace to proceed to your role dashboard</p>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {roles.map((item) => (
              <Link
                key={item.title}
                href={item.href}
                className="group p-5 rounded-2xl bg-[#18232F] border border-[#293746] hover:border-[#16A99C]/60 hover:bg-[#1f2d3d] transition-all flex flex-col justify-between shadow-lg"
              >
                <div>
                  <div className="flex items-center justify-between mb-3">
                    <span className="text-[10px] font-mono uppercase px-2 py-0.5 rounded bg-[#101D2C] text-[#A8BBCB] border border-[#293746]">
                      {item.role}
                    </span>
                    <span className="text-orange-400 group-hover:translate-x-1 transition-transform">
                      →
                    </span>
                  </div>
                  <h3 className="text-base font-bold text-white group-hover:text-orange-400 transition-colors mb-1.5">
                    {item.title}
                  </h3>
                  <p className="text-xs text-[#A8BBCB] leading-relaxed">
                    {item.desc}
                  </p>
                </div>
              </Link>
            ))}
          </div>
        </div>
      </main>

      <footer className="border-t border-[#293746] py-6 text-center text-xs text-[#A8BBCB] bg-[#101D2C]">
        WorkLedger © 2026. Verified Work. Earned Credit. All rights reserved.
      </footer>
    </div>
  );
}

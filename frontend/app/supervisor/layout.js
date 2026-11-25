import DashboardLayout from "../components/DashboardLayout";

export const metadata = {
  title: "Industry Supervisor Dashboard | WorkLedger",
  description: "Monitor assigned student interns, verify logged work hours, and submit evaluations with WorkLedger.",
};

export default function SupervisorLayout({ children }) {
  return (
    <DashboardLayout requiredRole="INDUSTRY_SUPERVISOR">
      {children}
    </DashboardLayout>
  );
}

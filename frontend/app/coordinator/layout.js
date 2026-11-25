import DashboardLayout from "../components/DashboardLayout";

export const metadata = {
  title: "Internship Coordinator Dashboard | WorkLedger",
  description: "Department placement monitoring, supervisor assignment, and accreditation compliance with WorkLedger.",
};

export default function CoordinatorLayout({ children }) {
  return (
    <DashboardLayout requiredRole="INTERNSHIP_COORDINATOR">
      {children}
    </DashboardLayout>
  );
}

import DashboardLayout from "../components/DashboardLayout";

export const metadata = {
  title: "Student Dashboard | WorkLedger",
  description: "Manage applications, track verified internship hours, and review academic credit mappings with WorkLedger.",
};

export default function StudentLayout({ children }) {
  return (
    <DashboardLayout requiredRole="STUDENT">
      {children}
    </DashboardLayout>
  );
}

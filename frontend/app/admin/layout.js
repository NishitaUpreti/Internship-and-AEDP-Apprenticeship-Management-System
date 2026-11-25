import DashboardLayout from "../components/DashboardLayout";

export const metadata = {
  title: "Administrative & Executive Suite | WorkLedger",
  description: "Institutional governance, NEP compliance analytics, and system audit trail with WorkLedger.",
};

export default function AdminLayout({ children }) {
  return (
    <DashboardLayout requiredRole={["ADMIN", "HOD", "DEAN"]}>
      {children}
    </DashboardLayout>
  );
}

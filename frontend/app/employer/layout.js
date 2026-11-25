import DashboardLayout from "../components/DashboardLayout";

export const metadata = {
  title: "Employer Dashboard | WorkLedger",
  description: "Post opportunities, review student applicants, and manage active interns with WorkLedger.",
};

export default function EmployerLayout({ children }) {
  return (
    <DashboardLayout requiredRole="EMPLOYER_ADMIN">
      {children}
    </DashboardLayout>
  );
}

import DashboardLayout from "../components/DashboardLayout";

export const metadata = {
  title: "Faculty Supervisor Dashboard | WorkLedger",
  description: "Oversee academic internships, review tripartite agreements, and approve NEP credits with WorkLedger.",
};

export default function FacultyLayout({ children }) {
  return (
    <DashboardLayout requiredRole="FACULTY_SUPERVISOR">
      {children}
    </DashboardLayout>
  );
}

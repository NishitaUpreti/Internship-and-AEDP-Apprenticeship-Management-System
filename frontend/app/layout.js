import "./globals.css";

export const metadata = {
  title: "WorkLedger | Verified Work. Earned Credit.",
  description: "WorkLedger — Connecting students, universities and industry through verified workplace learning and academic credit management.",
  icons: {
    icon: "/favicon.svg",
    shortcut: "/favicon.svg",
    apple: "/workledger-icon.svg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="en" className="h-full bg-[#0A0A0A]">
      <body className="min-h-screen flex flex-col bg-[#0A0A0A] text-[#F5F5F5] antialiased font-sans selection:bg-[#FF7900]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}

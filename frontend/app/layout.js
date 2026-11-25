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
    <html lang="en" className="h-full bg-[#101D2C]">
      <body className="min-h-screen flex flex-col bg-[#101D2C] text-gray-100 antialiased font-sans">
        {children}
      </body>
    </html>
  );
}

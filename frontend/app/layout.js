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
    <html lang="en" className="h-full bg-[var(--wl-bg)]" suppressHydrationWarning>
      <head>
        <meta name="color-scheme" content="light dark" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Anton&family=Inter+Tight:wght@400;500;600;700&display=swap"
          rel="stylesheet"
        />
        <script
          dangerouslySetInnerHTML={{
            __html: `try{var s=localStorage.getItem("color-scheme");var m=document.querySelector('meta[name="color-scheme"]');var d=s==="light"||s==="dark"?s:(window.matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light");document.documentElement.dataset.theme=d;document.documentElement.style.colorScheme=d;if(m)m.setAttribute("content",s==="light"||s==="dark"?s:"light dark");}catch(e){}`,
          }}
        />
      </head>
      <body className="min-h-screen flex flex-col bg-[var(--wl-bg)] text-[var(--wl-text)] antialiased font-sans selection:bg-[#FF7900]/30 selection:text-white">
        {children}
      </body>
    </html>
  );
}

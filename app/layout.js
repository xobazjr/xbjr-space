import "./globals.css";
import "./scale.css";
import "./profile.css";
import "./profile-shorts-light.css";
import "./profile-cover.css";
import "./profile-extra.css";
import "./profile-panel.css";
import "./image-lightbox.css";
import "./social.css";
import "./app-shell.css";
import "./viewer-shell.css";
import "./page-header.css";
import "./page-header-extra.css";
import "./page-header-spacing.css";
import "./notification-feedback.css";
import "./messages.css";

export const metadata = {
  title: "XBJR Space — พื้นที่แบ่งปันเรื่องราว",
  description: "ฟีดโซเชียลเรียบง่ายสำหรับเรื่องราวของคุณ",
  icons: {
    icon: "/xobazjr.jpg",
    shortcut: "/xobazjr.jpg",
    apple: "/xobazjr.jpg",
  },
};

export default function RootLayout({ children }) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link href="https://fonts.googleapis.com/css2?family=Google+Sans+Flex:wght@400..700&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}

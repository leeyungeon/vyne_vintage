import "./globals.css";

export const metadata = {
  title: "VYNE | Fashion Store",
  description: "VYNE 패션 컬렉션 온라인 스토어"
};

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <body>{children}</body>
    </html>
  );
}

export const metadata = { title: 'Gate Shop' };

export default function RootLayout({ children }) {
  return (
    <html lang="en">
      <body style={{ fontFamily: 'system-ui, sans-serif', margin: 0, padding: '2rem', maxWidth: 720 }}>
        <header style={{ marginBottom: '2rem' }}>
          <a href="/" style={{ textDecoration: 'none', color: 'inherit' }}>
            <strong>Gate Shop</strong>
          </a>
          <span style={{ float: 'right' }}>
            <a href="/cart">Cart</a>
          </span>
        </header>
        {children}
      </body>
    </html>
  );
}

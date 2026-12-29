const ROUTES = [
  { path: "GET /api/health", purpose: "Service health check (no secrets, no DB data)." },
  { path: "/admin", purpose: "Admin dashboard — protected, arrives in Phase 5." },
  { path: "/api/*", purpose: "Products, orders, auth, inventory — arrives in Phase 4." },
] as const;

export default function ServerHomePage() {
  return (
    <main className="min-h-screen bg-ivory text-charcoal">
      <section className="mx-auto max-w-4xl px-6 py-24">
        <p className="text-xs font-semibold uppercase tracking-[0.35em] text-gold">
          RUPVELLE Server
        </p>
        <h1 className="font-display mt-4 text-5xl font-medium text-maroon">
          API &amp; Admin — not the storefront
        </h1>
        <p className="mt-4 max-w-2xl text-base leading-relaxed text-charcoal/70">
          এই Deployment-এ থাকবে Secure Backend API এবং Admin Dashboard।
          Public Shopping Website আলাদা Deployment-এ আছে
          (rupvelle.vercel.app)। এখানে Phase 1-এ কোনো ভুয়া Analytics বা
          Order সংখ্যা দেখানো হচ্ছে না — সব সংখ্যা পরে বাস্তব Database
          থেকে আসবে।
        </p>
        <ul className="mt-10 space-y-3">
          {ROUTES.map((route) => (
            <li
              key={route.path}
              className="flex flex-col gap-1 rounded-xl border border-beige bg-white px-5 py-4 shadow-sm md:flex-row md:items-center md:justify-between"
            >
              <code className="font-semibold text-maroon">{route.path}</code>
              <span className="text-sm text-charcoal/70">{route.purpose}</span>
            </li>
          ))}
        </ul>
      </section>
    </main>
  );
}

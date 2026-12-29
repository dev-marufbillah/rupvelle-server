export default function AdminPage() {
  return (
    <main className="min-h-screen bg-ivory px-6 py-24 text-charcoal">
      <div className="mx-auto max-w-3xl">
        <h1 className="font-display text-4xl font-medium text-maroon">
          Admin Dashboard
        </h1>
        <p className="mt-4 leading-relaxed text-charcoal/70">
          Phase 5-এ এখানে Protected Admin Dashboard আসবে (Admin Login,
          Role-Based Access, Audit Log সহ)। Phase 1-এ এই রুটটি শুধু
          জায়গা ধরে রাখার জন্য আছে — কোনো Dashboard Data বা ভুয়া সংখ্যা
          এখানে দেখানো হচ্ছে না।
        </p>
      </div>
    </main>
  );
}

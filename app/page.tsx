export default function Home() {
  return (
    <main className="min-h-screen w-full overflow-hidden bg-white">
      <iframe
        title="Y.P. Student Council — Desktop"
        src="/stitch/home/desktop.html"
        className="hidden h-[100dvh] w-full border-0 md:block"
      />
      <iframe
        title="Y.P. Student Council — Mobile"
        src="/stitch/home/mobile.html"
        className="block h-[100dvh] w-full border-0 md:hidden"
      />
    </main>
  );
}

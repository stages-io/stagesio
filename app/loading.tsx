export default function Loading() {
  return (
    <main className="min-h-screen bg-[#F8FAFC] dark:bg-gray-900 p-8">
      <div className="max-w-6xl mx-auto">
        {/* Header skeleton */}
        <div className="bg-white dark:bg-gray-800 rounded-xl border border-gray-200 dark:border-gray-700 mb-4 px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex items-center justify-between animate-pulse">
          <div className="flex items-center gap-3">
            <div className="w-12 h-12 rounded-lg bg-gray-200 dark:bg-gray-700" />
            <div className="w-28 h-6 rounded bg-gray-200 dark:bg-gray-700" />
          </div>
          <div className="flex gap-2">
            <div className="w-9 h-9 rounded-lg bg-gray-200 dark:bg-gray-700" />
            <div className="w-9 h-9 rounded-lg bg-gray-200 dark:bg-gray-700" />
            <div className="w-32 h-9 rounded-lg bg-gray-200 dark:bg-gray-700 hidden md:block" />
          </div>
        </div>

        {/* Tagline skeleton */}
        <div className="flex justify-center mb-8">
          <div className="w-72 h-5 rounded bg-gray-200 dark:bg-gray-700 animate-pulse" />
        </div>

        {/* Table skeleton */}
        <div className="bg-white dark:bg-gray-800 rounded-xl shadow-xl border border-gray-200 dark:border-gray-700 overflow-hidden">
          {/* Header row */}
          <div className="bg-gradient-to-r from-[#F8FAFC] to-[#E2E8F0] dark:from-gray-800 dark:to-gray-700 border-b-2 border-[#3B82F6] px-5 py-4 flex gap-8 animate-pulse">
            {["w-28", "w-20", "w-12", "w-16", "w-48"].map((w, i) => (
              <div key={i} className={`${w} h-4 rounded bg-gray-300 dark:bg-gray-600`} />
            ))}
          </div>
          {/* Rows */}
          {Array.from({ length: 8 }).map((_, i) => (
            <div
              key={i}
              className="border-t border-gray-200 dark:border-gray-700 px-5 py-4 flex gap-8 items-center animate-pulse"
            >
              <div className="flex items-center gap-2 w-40">
                <div className="w-8 h-8 rounded bg-gray-200 dark:bg-gray-700 shrink-0" />
                <div className="w-24 h-4 rounded bg-gray-200 dark:bg-gray-700" />
              </div>
              <div className="w-24 h-4 rounded bg-gray-200 dark:bg-gray-700" />
              <div className="w-12 h-4 rounded bg-gray-200 dark:bg-gray-700" />
              <div className="w-16 h-4 rounded bg-gray-200 dark:bg-gray-700" />
              <div className="flex gap-2">
                <div className="w-16 h-6 rounded bg-gray-200 dark:bg-gray-700" />
                <div className="w-4 h-4 rounded bg-gray-200 dark:bg-gray-700 self-center" />
                <div className="w-20 h-6 rounded bg-gray-200 dark:bg-gray-700" />
              </div>
            </div>
          ))}
        </div>
      </div>
    </main>
  );
}

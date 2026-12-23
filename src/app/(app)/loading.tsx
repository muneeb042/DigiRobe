export default function Loading() {
  return <div role="status" aria-label="Loading"><div className="skeleton mb-10 h-12 w-64 rounded-md" /><div className="grid grid-cols-2 gap-x-4 gap-y-8 sm:grid-cols-3 xl:grid-cols-5">{Array.from({ length: 10 }, (_, i) => <div key={i}><div className="skeleton aspect-4/5 rounded-md" /><div className="skeleton mt-3 h-4 w-2/3 rounded" /></div>)}</div></div>;
}

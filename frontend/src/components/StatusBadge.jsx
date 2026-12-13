export default function StatusBadge({ status = 'In Progress', signOffDate = null }) {
  const label = signOffDate ? 'Signed Off' : status || 'In Progress';

  let styles = 'bg-blue-50 text-blue-700 border-blue-200';
  if (signOffDate || label.includes('Approved') || label === 'Verified') {
    styles = 'bg-emerald-50 text-emerald-700 border-emerald-200';
  } else if (label.includes('Review') || label.includes('Pending') || label.includes('Awaiting')) {
    styles = 'bg-amber-50 text-amber-800 border-amber-200';
  } else if (label.includes('Revision')) {
    styles = 'bg-red-50 text-red-700 border-red-200';
  } else if (label === 'Not Started') {
    styles = 'bg-slate-100 text-slate-600 border-slate-200';
  }

  return (
    <span className={`inline-flex items-center px-3 py-1 rounded-full border text-xs font-semibold ${styles}`}>
      {label}
    </span>
  );
}

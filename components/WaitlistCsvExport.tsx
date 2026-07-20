"use client";

type WaitlistRow = {
  email: string;
  name: string | null;
  company: string | null;
  interestedPlan: string | null;
  notes: string | null;
  source: string | null;
  createdAt: string;
};

function csvCell(value: string) {
  // Spreadsheet programs evaluate cells beginning with these characters as
  // formulas, even when the CSV cell is quoted.
  const safeValue = /^[=+\-@]/.test(value) ? `'${value}` : value;
  return `"${safeValue.replace(/"/g, '""')}"`;
}

export default function WaitlistCsvExport({ rows }: { rows: WaitlistRow[] }) {
  const exportCsv = () => {
    const csv = [
      ["email", "name", "company", "plan", "notes", "source", "createdAt"],
      ...rows.map((row) => [
        row.email,
        row.name || "",
        row.company || "",
        row.interestedPlan || "",
        row.notes || "",
        row.source || "",
        row.createdAt,
      ]),
    ]
      .map((row) => row.map(csvCell).join(","))
      .join("\n");

    const blob = new Blob([csv], { type: "text/csv;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = `mergeecho-waitlist-${new Date().toISOString().slice(0, 10)}.csv`;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <button
      type="button"
      onClick={exportCsv}
      className="text-sm px-4 py-1.5 rounded-lg border border-white/15 hover:bg-white/5"
    >
      Export CSV
    </button>
  );
}

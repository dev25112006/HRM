export default async function PlaceholderPage({
  params,
}: {
  params: Promise<{ section: string }>;
}) {
  const { section } = await params;
  return (
    <div className="space-y-2">
      <h2 className="text-2xl font-semibold text-slate-800 capitalize">
        {section}
      </h2>
      <p className="text-sm text-slate-500">
        This module is not implemented yet. Foundation build only.
      </p>
    </div>
  );
}


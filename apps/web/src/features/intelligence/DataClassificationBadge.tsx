import { CLASSIFICATION_STYLES, DataClassification } from './types';

export function DataClassificationBadge({
  classification,
}: {
  classification: DataClassification | string;
}) {
  const cfg =
    CLASSIFICATION_STYLES[classification as DataClassification] ?? {
      label: classification,
      className: 'bg-gray-100 text-gray-800 border-gray-300',
    };
  return (
    <span
      className={`inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium border ${cfg.className}`}
    >
      {cfg.label}
    </span>
  );
}

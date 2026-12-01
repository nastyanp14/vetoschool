import './ContentAccessSwitch.css';

export default function ContentAccessSwitch({
  checked, label, status, onToggle, disabled, busy,
}: {
  checked: boolean;
  label: string;
  status: string;
  onToggle: () => void;
  disabled?: boolean;
  busy?: boolean;
}) {
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} aria-busy={busy}
      disabled={disabled} onClick={onToggle} className="content-access-switch">
      <span>{status}</span><i aria-hidden="true"><b /></i>
    </button>
  );
}

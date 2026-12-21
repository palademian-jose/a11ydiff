import { useId } from 'react';

interface Props {
  label: string;
  type?: string;
  hint?: string;
  placeholder?: string;
}

export function Field({ label, type = 'text', hint, placeholder }: Props) {
  const id = useId();
  return (
    <div className="field">
      <label htmlFor={id}>{label}</label>
      <input id={id} type={type} placeholder={placeholder} />
      {hint && <small className="hint">{hint}</small>}
    </div>
  );
}

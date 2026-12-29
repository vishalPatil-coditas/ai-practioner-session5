import { SelectField } from "@/components/form-field";
import type { PersonRef } from "@/lib/incidents";

type Props = {
  label: string;
  members: PersonRef[];
  /** A member's ID, or null when unfilled. */
  value: string | null;
  allowUnfilled?: boolean;
  /** Shown while nothing is chosen, where a choice is required. */
  placeholder?: string;
  onChange: (value: string | null) => void;
  error?: string;
};

export function MemberPicker(props: Props) {
  const { label, members, value, allowUnfilled, placeholder, onChange, error } = props;
  return (
    <SelectField
      label={label}
      error={error}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value || null)}
    >
      {allowUnfilled && <option value="">Unfilled</option>}
      {placeholder && <option value="">{placeholder}</option>}
      {members.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

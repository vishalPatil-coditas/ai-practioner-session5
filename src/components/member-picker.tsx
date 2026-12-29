import { SelectField } from "@/components/form-field";
import type { PersonRef } from "@/lib/incidents";

type Props = {
  label: string;
  members: PersonRef[];
  /** A member's ID, or null when unfilled. */
  value: string | null;
  allowUnfilled?: boolean;
  onChange: (value: string | null) => void;
  error?: string;
};

export function MemberPicker({ label, members, value, allowUnfilled, onChange, error }: Props) {
  return (
    <SelectField
      label={label}
      error={error}
      value={value ?? ""}
      onChange={(event) => onChange(event.target.value || null)}
    >
      {allowUnfilled && <option value="">Unfilled</option>}
      {members.map(({ id, name }) => (
        <option key={id} value={id}>
          {name}
        </option>
      ))}
    </SelectField>
  );
}

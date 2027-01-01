import { readField } from '../../common/form/AccountFormInput.jsx';

/**
 * One labelled account select of the schedule form, grouped by account type.
 *
 * @description The value comes from `state.fields[name]` and the error from
 * `state.fieldErrors[name]`.
 * @param {{name: string, label: string, options: {groups: Array<object>,
 *   extra: Array<Array<string>>, placeholder: string}, state: object, onChange: Function}}
 *   props - The field name, label, options, form state and change handler.
 * @returns {React.ReactElement} The field.
 */
export default function ScheduleAccountSelect({
  name, label, options, state, onChange,
}) {
  const error = readField(state.fieldErrors, name);
  const id = `${state.idPrefix}${name}`;

  return (
    <div className="mb-3">
      <label className="form-label" htmlFor={id}>{label}</label>
      <select
        id={id}
        name={name}
        className={`form-select${error ? ' is-invalid' : ''}`}
        value={String(readField(state.fields, name) ?? '')}
        onChange={onChange}
      >
        <option value="">{options.placeholder}</option>
        {options.extra.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
        {options.groups.map((group) => (
          <optgroup key={group.label} label={group.label}>
            {group.options.map(([value, text]) => <option key={value} value={value}>{text}</option>)}
          </optgroup>
        ))}
      </select>
      {error && <div className="invalid-feedback">{error}</div>}
    </div>
  );
}

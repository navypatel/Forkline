import { useState } from 'react';
import { validateCheckout, validateField, toDeliveryPayload } from '../../lib/validation.js';
import { Spinner } from '../ui/Primitives.jsx';

const EMPTY_FORM = {
  name: '',
  phone: '',
  address: '',
  city: '',
  postalCode: '',
  instructions: '',
};

/**
 * Delivery details form.
 *
 * Validation timing follows the "reward early, punish late" rule: a field is
 * only marked invalid after the user has left it once (`touched`), but once it
 * is showing an error it re-validates on every keystroke so the message clears
 * the moment the input becomes valid.
 */
export function CheckoutForm({ onSubmit, isSubmitting, serverErrors = {} }) {
  const [values, setValues] = useState(EMPTY_FORM);
  const [touched, setTouched] = useState({});
  const [errors, setErrors] = useState({});

  // Server-side field errors win — they reflect the authoritative rules.
  const visibleErrors = { ...errors, ...serverErrors };

  const handleChange = (field) => (event) => {
    const { value } = event.target;
    setValues((previous) => ({ ...previous, [field]: value }));

    if (touched[field] || errors[field]) {
      setErrors((previous) => ({ ...previous, [field]: validateField(field, value) }));
    }
  };

  const handleBlur = (field) => () => {
    setTouched((previous) => ({ ...previous, [field]: true }));
    setErrors((previous) => ({ ...previous, [field]: validateField(field, values[field]) }));
  };

  const handleSubmit = (event) => {
    event.preventDefault();

    const { isValid, errors: validationErrors } = validateCheckout(values);
    if (!isValid) {
      setErrors(validationErrors);
      setTouched(Object.keys(EMPTY_FORM).reduce((all, key) => ({ ...all, [key]: true }), {}));

      // Move focus to the first problem so keyboard/AT users are not stranded
      // at the bottom of the form.
      document.getElementById(`field-${Object.keys(validationErrors)[0]}`)?.focus();
      return;
    }

    onSubmit(toDeliveryPayload(values));
  };

  const field = (name, label, { type = 'text', placeholder, optional, textarea } = {}) => {
    const error = visibleErrors[name];
    const inputId = `field-${name}`;
    const errorId = `${inputId}-error`;
    const Tag = textarea ? 'textarea' : 'input';

    return (
      <div className="field">
        <label className="field__label" htmlFor={inputId}>
          {label} {optional ? <span className="field__optional">(optional)</span> : null}
        </label>
        <Tag
          id={inputId}
          name={name}
          type={textarea ? undefined : type}
          value={values[name]}
          onChange={handleChange(name)}
          onBlur={handleBlur(name)}
          placeholder={placeholder}
          aria-invalid={error ? 'true' : 'false'}
          aria-describedby={error ? errorId : undefined}
          disabled={isSubmitting}
        />
        {error ? (
          <span className="field__error" id={errorId} role="alert">
            <span aria-hidden="true">⚠</span> {error}
          </span>
        ) : null}
      </div>
    );
  };

  return (
    <form className="card card--padded" onSubmit={handleSubmit} noValidate>
      <h2 className="panel-title">Delivery details</h2>

      {field('name', 'Full name', { placeholder: 'Aarav Sharma' })}
      {field('phone', 'Phone number', { type: 'tel', placeholder: '+91 98765 43210' })}
      {field('address', 'Delivery address', {
        textarea: true,
        placeholder: 'Flat / house no., street, area, landmark',
      })}

      <div className="field-grid">
        {field('city', 'City', { placeholder: 'Mumbai', optional: true })}
        {field('postalCode', 'Postal code', { placeholder: '400050', optional: true })}
      </div>

      {field('instructions', 'Delivery instructions', {
        textarea: true,
        placeholder: 'Ring the bell twice, leave at the door…',
        optional: true,
      })}

      <button type="submit" className="btn btn--primary btn--lg btn--block" disabled={isSubmitting}>
        {isSubmitting ? (
          <>
            <Spinner label="Placing your order" /> Placing order…
          </>
        ) : (
          'Place order'
        )}
      </button>
    </form>
  );
}

export default CheckoutForm;

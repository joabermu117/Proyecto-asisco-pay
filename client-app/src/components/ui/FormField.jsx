import React from 'react';
import styles from './FormField.module.css';

/**
 * Componente reutilizable de campo de formulario (inspirado en FormControl de Angular).
 * Integra React Hook Form + filtros de entrada en vivo + accesibilidad ARIA.
 *
 * Características:
 * - Bloquea en tiempo real caracteres no permitidos mediante la prop `filter`.
 * - Muestra estados visuales (error / válido) después de que el usuario interactúa con el campo.
 * - Incluye ícono y mensaje de error accesible (`aria-invalid`, `aria-describedby`, `aria-errormessage`).
 *
 * @param {object}   props
 * @param {string}   props.id          - ID único del control HTML
 * @param {string}   props.name        - Nombre del campo registrado en React Hook Form
 * @param {string}   props.label       - Etiqueta visible sobre el campo
 * @param {string}   [props.hint]      - Texto de ayuda opcional ubicado encima del input
 * @param {Function} props.register    - Función `register` de useForm()
 * @param {object}   [props.error]     - Objeto de error de `formState.errors[name]`
 * @param {boolean}  [props.isTouched] - Booleano de `formState.touchedFields[name]`
 * @param {boolean}  [props.isDirty]   - Booleano de `formState.dirtyFields[name]`
 * @param {Function} [props.filter]    - Función limpiadora en vivo (ej: `onlyDigits`, `cleanEmail`)
 * @param {string}   [props.as]        - Elemento a renderizar: `'input'` | `'select'` | `'textarea'`
 * @param {Array}    [props.options]   - Opciones `{ id, label }` cuando `as="select"`
 * @param {boolean}  [props.identifier] - Si es true, desactiva autocorrect/autocapitalize/spellcheck
 */
const FormField = ({
  id,
  name,
  label,
  hint,
  register,
  error,
  isTouched,
  isDirty,
  filter,
  as = 'input',
  options = [],
  identifier = false,
  className = '',
  onChange: externalOnChange,
  ...rest
}) => {
  const fieldId = id || `field-${name}`;
  const hintId = `${fieldId}-hint`;
  const errorId = `${fieldId}-error`;

  const hasError = Boolean(error?.message);
  const isSuccess = !hasError && Boolean(isTouched || isDirty) && as !== 'select';

  const registration = register(name, {
    onChange: (e) => {
      if (typeof filter === 'function') {
        const cleaned = filter(e.target.value);
        if (cleaned !== e.target.value) {
          e.target.value = cleaned;
        }
      }
      if (typeof externalOnChange === 'function') {
        externalOnChange(e);
      }
    },
  });

  const describedBy = [hint ? hintId : null, hasError ? errorId : null]
    .filter(Boolean)
    .join(' ') || undefined;

  const identifierProps = identifier
    ? {
        autoCorrect: 'off',
        autoCapitalize: 'off',
        spellCheck: false,
      }
    : {};

  const controlClassName = [
    as === 'select' ? styles.select : styles.input,
    hasError ? styles.controlInvalid : '',
    isSuccess ? styles.controlValid : '',
  ]
    .filter(Boolean)
    .join(' ');

  return (
    <div className={`${styles.field} ${className}`.trim()}>
      <div className={styles.labelRow}>
        <label className={styles.label} htmlFor={fieldId}>
          {label}
        </label>
        {isSuccess && (
          <span className={styles.validBadge} aria-hidden="true" title="Campo válido">
            ✓
          </span>
        )}
      </div>

      {hint && (
        <span id={hintId} className={styles.hint}>
          {hint}
        </span>
      )}

      {as === 'select' ? (
        <select
          id={fieldId}
          className={controlClassName}
          aria-invalid={hasError ? 'true' : 'false'}
          aria-describedby={describedBy}
          aria-errormessage={hasError ? errorId : undefined}
          {...registration}
          {...rest}
        >
          {options.map((opt) => (
            <option key={opt.id} value={opt.id}>
              {opt.label}
            </option>
          ))}
        </select>
      ) : as === 'textarea' ? (
        <textarea
          id={fieldId}
          className={controlClassName}
          aria-invalid={hasError ? 'true' : 'false'}
          aria-describedby={describedBy}
          aria-errormessage={hasError ? errorId : undefined}
          {...identifierProps}
          {...registration}
          {...rest}
        />
      ) : (
        <input
          id={fieldId}
          className={controlClassName}
          aria-invalid={hasError ? 'true' : 'false'}
          aria-describedby={describedBy}
          aria-errormessage={hasError ? errorId : undefined}
          {...identifierProps}
          {...registration}
          {...rest}
        />
      )}

      {hasError && (
        <div id={errorId} className={styles.errorMessage} role="alert" aria-live="polite">
          <span className={styles.errorIcon} aria-hidden="true">
            !
          </span>
          <span>{error.message}</span>
        </div>
      )}
    </div>
  );
};

export default FormField;

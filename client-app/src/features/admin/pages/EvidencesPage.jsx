import React, { useId, useMemo, useRef, useState } from "react";
import Badge from "../../../components/ui/Badge.jsx";
import Button from "../../../components/ui/Button.jsx";
import {
  CameraIcon,
  CheckCircleIcon,
  MailStepIcon,
  PlusIcon,
} from "../../../components/ui/Icons.jsx";
import KpiCard from "../../../components/ui/KpiCard.jsx";
import SearchInput from "../../../components/ui/SearchInput.jsx";
import { NativeModalDialog } from "../../donations/components/DonorActionModals.jsx";
import "./EvidencesPage.css";

const MAX_PHOTO_SIZE_BYTES = 8 * 1024 * 1024; // 8 MB

const getTodayIsoDate = () => {
  const now = new Date();
  const y = now.getFullYear();
  const m = String(now.getMonth() + 1).padStart(2, "0");
  const d = String(now.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const parseLocalSafeDate = (dateValue) => {
  if (!dateValue) return null;
  if (dateValue instanceof Date) return dateValue;

  const str = String(dateValue).trim();

  // Cuando viene de un <input type="date"> ("YYYY-MM-DD"), new Date("YYYY-MM-DD")
  // lo interpreta como medianoche UTC (00:00Z), lo que en Colombia (UTC-5) resta 5 horas
  // y muestra el día anterior. Lo construimos en hora local al mediodía (12:00).
  const dateOnlyMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
  }

  // Si viene de BD con medianoche UTC exacta ("YYYY-MM-DDT00:00:00.000Z"),
  // también preservamos la fecha calendario nominal en hora local.
  const utcMidnightMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})T00:00:00/);
  if (utcMidnightMatch) {
    const [, y, m, d] = utcMidnightMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
  }

  return new Date(str);
};

const toInputDateString = (dateValue) => {
  const parsed = parseLocalSafeDate(dateValue);
  if (!parsed || Number.isNaN(parsed.getTime())) return getTodayIsoDate();
  const y = parsed.getFullYear();
  const m = String(parsed.getMonth() + 1).padStart(2, "0");
  const d = String(parsed.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
};

const resolveEvidencePhotoUrl = (ev) =>
  ev?.url_foto || ev?.photos?.[0]?.url_foto || "";

const formatEvidenceDate = (dateValue) => {
  if (!dateValue) return "Fecha reciente";
  const parsed = parseLocalSafeDate(dateValue);
  if (!parsed || Number.isNaN(parsed.getTime())) return String(dateValue);
  return parsed.toLocaleDateString("es-CO", {
    day: "2-digit",
    month: "short",
    year: "numeric",
  });
};

/**
 * Vista administrativa del Banco de Evidencias (/admin/evidencias).
 * Permite subir fotografías con descripción a la base de datos PostgreSQL
 * (sin modificar las tablas Evidence y EvidencePhoto) para alimentar el banco de
 * evidencias destinado a correos de agradecimiento genéricos para los donadores.
 */
const EvidencesPage = ({
  evidences = [],
  donors = [],
  loading = false,
  onCreateEvidence,
  onUpdateEvidence,
  onDeleteEvidence,
  onSendMessage,
  onNotify,
}) => {
  const fileInputRef = useRef(null);
  const editFileInputRef = useRef(null);
  const formSectionRef = useRef(null);

  const previewModalTitleId = useId();
  const editModalTitleId = useId();

  // Estado del formulario de subida de nueva evidencia (solo foto + descripción + fecha)
  const [uploadMode, setUploadMode] = useState("file"); // 'file' | 'url'
  const [descripcion, setDescripcion] = useState("");
  const [fechaRegistro, setFechaRegistro] = useState(getTodayIsoDate);
  const [fileBase64, setFileBase64] = useState("");
  const [fileName, setFileName] = useState("");
  const [contentType, setContentType] = useState("");
  const [fileSizeLabel, setFileSizeLabel] = useState("");
  const [externalUrl, setExternalUrl] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  // Buscador de la galería
  const [searchQuery, setSearchQuery] = useState("");

  // Modal de previsualización de correo de agradecimiento con la evidencia seleccionada
  const [previewEvidence, setPreviewEvidence] = useState(null);
  const [selectedDonorIdForEmail, setSelectedDonorIdForEmail] = useState("");
  const [isSendingThankYou, setIsSendingThankYou] = useState(false);

  // Modal de edición de evidencia existente
  const [editingEvidence, setEditingEvidence] = useState(null);
  const [editDescripcion, setEditDescripcion] = useState("");
  const [editFecha, setEditFecha] = useState("");
  const [editFileBase64, setEditFileBase64] = useState("");
  const [editFileName, setEditFileName] = useState("");
  const [editContentType, setEditContentType] = useState("");
  const [editPhotoUrl, setEditPhotoUrl] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  // Métricas del banco de evidencias
  const kpis = useMemo(() => {
    const totalEvidences = evidences.length;
    const totalPhotos = evidences.reduce((acc, ev) => {
      const count = Array.isArray(ev.photos)
        ? ev.photos.length
        : ev.url_foto
          ? 1
          : 0;
      return acc + count;
    }, 0);

    const now = new Date();
    const thisMonthCount = evidences.filter((ev) => {
      const d = parseLocalSafeDate(ev.fecha_registro || ev.createdAt);
      return (
        d &&
        !Number.isNaN(d.getTime()) &&
        d.getMonth() === now.getMonth() &&
        d.getFullYear() === now.getFullYear()
      );
    }).length;

    return {
      totalEvidences,
      totalPhotos,
      thisMonthCount,
    };
  }, [evidences]);

  const filteredEvidences = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return evidences;
    return evidences.filter((ev) => {
      const d = (ev.descripcion || "").toLowerCase();
      return d.includes(q);
    });
  }, [evidences, searchQuery]);

  // Procesamiento de archivo de imagen seleccionado o arrastrado
  const processSelectedFile = (file, isEdit = false) => {
    if (!file) return;

    const validTypes = [
      "image/jpeg",
      "image/jpg",
      "image/png",
      "image/webp",
      "image/gif",
    ];
    if (!validTypes.includes(file.type.toLowerCase())) {
      const msg =
        "Formato no válido. Selecciona una imagen JPG, PNG, WEBP o GIF.";
      setFormError(msg);
      onNotify?.(msg);
      return;
    }

    if (file.size > MAX_PHOTO_SIZE_BYTES) {
      const msg = "La fotografía supera el tamaño máximo permitido de 8 MB.";
      setFormError(msg);
      onNotify?.(msg);
      return;
    }

    setFormError("");
    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = String(reader.result || "");
      if (isEdit) {
        setEditFileBase64(dataUrl);
        setEditFileName(file.name);
        setEditContentType(file.type);
        setEditPhotoUrl(dataUrl);
      } else {
        setFileBase64(dataUrl);
        setFileName(file.name);
        setContentType(file.type);
        const kb = (file.size / 1024).toFixed(1);
        setFileSizeLabel(
          file.size >= 1024 * 1024
            ? `${(file.size / (1024 * 1024)).toFixed(2)} MB`
            : `${kb} KB`,
        );
      }
    };
    reader.onerror = () => {
      setFormError("No se pudo leer el archivo de imagen seleccionado.");
    };
    reader.readAsDataURL(file);
  };

  const handleFileChange = (e) => {
    const file = e.target.files?.[0];
    processSelectedFile(file, false);
  };

  const handleDrop = (e) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) {
      setUploadMode("file");
      processSelectedFile(file, false);
    }
  };

  const handleClearSelectedPhoto = () => {
    setFileBase64("");
    setFileName("");
    setContentType("");
    setFileSizeLabel("");
    setExternalUrl("");
    if (fileInputRef.current) {
      fileInputRef.current.value = "";
    }
  };

  const currentPreviewSrc =
    uploadMode === "file" ? fileBase64 : externalUrl.trim();

  // Guardar nueva evidencia en la base de datos
  const handleSubmitNewEvidence = async (e) => {
    e.preventDefault();
    setFormError("");

    const cleanDesc = descripcion.trim();

    if (cleanDesc.length < 3) {
      setFormError(
        "Ingresa una descripción para la evidencia (mínimo 3 caracteres).",
      );
      return;
    }

    if (uploadMode === "file" && !fileBase64) {
      setFormError(
        "Selecciona o arrastra una fotografía para subir al banco de evidencias.",
      );
      return;
    }

    if (uploadMode === "url" && !externalUrl.trim()) {
      setFormError("Ingresa la URL de la fotografía.");
      return;
    }

    setIsSubmitting(true);
    try {
      const photoPayload =
        uploadMode === "file"
          ? {
              file_base64: fileBase64,
              file_name: fileName || "evidencia-asisco.jpg",
              content_type: contentType || "image/jpeg",
            }
          : {
              url_foto: externalUrl.trim(),
            };

      const payload = {
        descripcion: cleanDesc,
        fecha_registro: fechaRegistro
          ? new Date(`${fechaRegistro}T12:00:00`).toISOString()
          : new Date().toISOString(),
        photos: [photoPayload],
      };

      await onCreateEvidence?.(payload);

      // Limpiar formulario tras guardado exitoso
      setDescripcion("");
      setFechaRegistro(getTodayIsoDate());
      handleClearSelectedPhoto();
    } catch (err) {
      setFormError(
        err?.message ||
          "Ocurrió un error al guardar la evidencia en la base de datos.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Abrir modal de edición
  const handleOpenEditModal = (ev) => {
    setEditingEvidence(ev);
    setEditDescripcion(ev.descripcion || "");
    const rawDate = ev.fecha_registro || ev.createdAt;
    setEditFecha(toInputDateString(rawDate));
    setEditPhotoUrl(resolveEvidencePhotoUrl(ev));
    setEditFileBase64("");
    setEditFileName("");
    setEditContentType("");
  };

  const handleSubmitEditEvidence = async (e) => {
    e.preventDefault();
    if (!editingEvidence) return;

    const cleanDesc = editDescripcion.trim();
    if (cleanDesc.length < 3) {
      onNotify?.("La descripción es obligatoria (mínimo 3 caracteres).");
      return;
    }

    setIsUpdating(true);
    try {
      const updatePayload = {
        descripcion: cleanDesc,
        fecha_registro: editFecha
          ? new Date(`${editFecha}T12:00:00`).toISOString()
          : undefined,
      };

      if (editFileBase64) {
        updatePayload.photos = [
          {
            file_base64: editFileBase64,
            file_name: editFileName || "evidencia-actualizada.jpg",
            content_type: editContentType || "image/jpeg",
          },
        ];
      } else if (
        editPhotoUrl &&
        editPhotoUrl !== resolveEvidencePhotoUrl(editingEvidence)
      ) {
        updatePayload.photos = [
          {
            url_foto: editPhotoUrl.trim(),
          },
        ];
      }

      await onUpdateEvidence?.(editingEvidence.id, updatePayload);
      setEditingEvidence(null);
    } finally {
      setIsUpdating(false);
    }
  };

  // Abrir modal de previsualización de correo genérico de agradecimiento
  const handleOpenPreviewModal = (ev) => {
    setPreviewEvidence(ev);
    const firstDonor = donors[0];
    setSelectedDonorIdForEmail(firstDonor ? String(firstDonor.id) : "");
  };

  const handleSendGenericThankYouEmail = async () => {
    if (!previewEvidence) return;
    if (!selectedDonorIdForEmail) {
      onNotify?.("Selecciona un donante destinatario para registrar el envío.");
      return;
    }

    const targetDonor = donors.find(
      (d) => String(d.id) === String(selectedDonorIdForEmail),
    );
    const donorName =
      targetDonor?.nombre_razon_social ||
      targetDonor?.nombre_completo ||
      "Apreciado benefactor";

    setIsSendingThankYou(true);
    try {
      await onSendMessage?.({
        donor: targetDonor,
        donante_id: selectedDonorIdForEmail,
        tipo_canal: "EMAIL",
        asunto:
          "¡Gracias por tu apoyo! Evidencia de impacto — Fundación ASISCO",
        cuerpo: `Hola ${donorName},\n\nGracias a tu generosidad seguimos transformando vidas en nuestra comunidad en Manizales.\n\n${previewEvidence.descripcion}\n\nCon profunda gratitud,\nFundación ASISCO UP`,
      });
      setPreviewEvidence(null);
    } finally {
      setIsSendingThankYou(false);
    }
  };

  return (
    <div className="asisco-evidences-page">
      {/* Encabezado principal */}
      <header className="asisco-evidences-page__header">
        <div>
          <h1 className="asisco-certs-page__title">
            Banco de Evidencias e Impacto
          </h1>
          <p className="asisco-certs-page__subtitle">
            Sube fotografías con su descripción a la base de datos. Este
            repositorio funcionará para el envío de correos de agradecimiento a
            los donadores.
          </p>
        </div>

        <div className="asisco-evidences-page__header-actions">
          <Button
            variant="primary"
            icon={<PlusIcon size={16} />}
            onClick={() => {
              formSectionRef.current?.scrollIntoView({ behavior: "smooth" });
            }}
          >
            Subir nueva evidencia
          </Button>
        </div>
      </header>

      {/* KPIs del Banco de Evidencias */}
      <section
        className="asisco-evidences-page__kpi-grid"
        aria-label="Métricas del banco de evidencias"
      >
        <KpiCard
          value={String(kpis.totalEvidences)}
          label="Evidencias en el Banco"
          sublabel="Registros activos en Base de Datos"
          tone="primary"
          icon={<CameraIcon size={20} />}
        />
        <KpiCard
          value={String(kpis.totalPhotos)}
          label="Fotografías Guardadas"
          sublabel="Disponibles para correos de impacto"
          tone="teal"
          icon={<CheckCircleIcon size={20} />}
        />
        <KpiCard
          value={String(kpis.thisMonthCount)}
          label="Registradas este mes"
          sublabel="Material reciente para donadores"
          tone="amber"
          icon={<MailStepIcon size={20} />}
        />
      </section>

      {/* Sección de Subida de Evidencia + Vista Previa de Correo de Agradecimiento */}
      <section
        ref={formSectionRef}
        className="asisco-evidences-page__upload-grid"
        aria-label="Subir nueva evidencia al banco"
      >
        {/* Columna izquierda: Formulario de carga de foto + descripción */}
        <div className="asisco-evidences-card">
          <div className="asisco-evidences-card__header">
            <div>
              <span className="asisco-evidences-card__eyebrow">
                NUEVO REGISTRO EN BASE DE DATOS
              </span>
              <h2 className="asisco-evidences-card__title">
                Subir fotografía al Banco de Evidencias
              </h2>
            </div>
            <div className="asisco-evidences-card__mode-switch" role="tablist">
              <button
                type="button"
                role="tab"
                aria-selected={uploadMode === "file"}
                className={`asisco-evidences-card__mode-btn ${
                  uploadMode === "file" ? "is-active" : ""
                }`}
                onClick={() => setUploadMode("file")}
              >
                Subir archivo
              </button>
              <button
                type="button"
                role="tab"
                aria-selected={uploadMode === "url"}
                className={`asisco-evidences-card__mode-btn ${
                  uploadMode === "url" ? "is-active" : ""
                }`}
                onClick={() => setUploadMode("url")}
              >
                URL de imagen
              </button>
            </div>
          </div>

          <form
            className="asisco-evidences-form"
            onSubmit={handleSubmitNewEvidence}
          >
            {formError && (
              <div className="asisco-evidences-form__error" role="alert">
                {formError}
              </div>
            )}

            {/* Zona de carga de fotografía */}
            {uploadMode === "file" ? (
              <div className="asisco-evidences-form__field">
                <label className="asisco-modal__label">
                  Fotografía de la evidencia *
                </label>

                <input
                  ref={fileInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp,image/gif"
                  onChange={handleFileChange}
                  className="asisco-evidences-form__file-input"
                  id="evidence-photo-file-input"
                />

                {!fileBase64 ? (
                  <div
                    className={`asisco-evidences-dropzone ${
                      isDragging ? "is-dragging" : ""
                    }`}
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDragging(true);
                    }}
                    onDragLeave={() => setIsDragging(false)}
                    onDrop={handleDrop}
                    onClick={() => fileInputRef.current?.click()}
                    role="button"
                    tabIndex={0}
                    onKeyDown={(e) => {
                      if (e.key === "Enter" || e.key === " ") {
                        e.preventDefault();
                        fileInputRef.current?.click();
                      }
                    }}
                  >
                    <div className="asisco-evidences-dropzone__icon">
                      <CameraIcon size={28} />
                    </div>
                    <p className="asisco-evidences-dropzone__title">
                      Haz clic para seleccionar una foto o arrástrala aquí
                    </p>
                    <p className="asisco-evidences-dropzone__hint">
                      Formatos soportados: JPG, PNG, WEBP o GIF (máx. 8 MB)
                    </p>
                  </div>
                ) : (
                  <div className="asisco-evidences-selected-photo">
                    <img
                      src={fileBase64}
                      alt="Vista previa de la foto seleccionada"
                      className="asisco-evidences-selected-photo__img"
                    />
                    <div className="asisco-evidences-selected-photo__meta">
                      <div>
                        <p className="asisco-evidences-selected-photo__name">
                          {fileName || "Fotografía seleccionada"}
                        </p>
                        <p className="asisco-evidences-selected-photo__size">
                          {fileSizeLabel} · Lista para guardar en Base de Datos
                        </p>
                      </div>
                      <div className="asisco-evidences-selected-photo__actions">
                        <Button
                          type="button"
                          variant="outline"
                          size="sm"
                          onClick={() => fileInputRef.current?.click()}
                        >
                          Cambiar foto
                        </Button>
                        <Button
                          type="button"
                          variant="link"
                          size="sm"
                          onClick={handleClearSelectedPhoto}
                        >
                          Quitar
                        </Button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            ) : (
              <div className="asisco-evidences-form__field">
                <label
                  className="asisco-modal__label"
                  htmlFor="evidence-photo-url"
                >
                  URL de la fotografía *
                </label>
                <input
                  id="evidence-photo-url"
                  type="url"
                  className="asisco-modal__input"
                  placeholder="https://ejemplo.org/fotos/taller-asisco.jpg"
                  value={externalUrl}
                  onChange={(e) => setExternalUrl(e.target.value)}
                />
              </div>
            )}

            {/* Descripción */}
            <div className="asisco-modal__field">
              <label
                className="asisco-modal__label"
                htmlFor="evidence-description"
              >
                Descripción de la evidencia *
              </label>
              <textarea
                id="evidence-description"
                rows={4}
                className="asisco-modal__textarea"
                placeholder="Describe la actividad o el impacto logrado en esta jornada. Este texto acompañará la fotografía cuando se envíen correos de agradecimiento a los donadores..."
                value={descripcion}
                onChange={(e) => setDescripcion(e.target.value)}
                required
              />
            </div>

            {/* Fecha de registro */}
            <div className="asisco-modal__field" style={{ maxWidth: "240px" }}>
              <label className="asisco-modal__label" htmlFor="evidence-date">
                Fecha de la evidencia
              </label>
              <input
                id="evidence-date"
                type="date"
                className="asisco-modal__input"
                value={fechaRegistro}
                onChange={(e) => setFechaRegistro(e.target.value)}
              />
            </div>

            <div className="asisco-evidences-form__footer">
              <span className="asisco-evidences-form__db-note">
                Se almacena en las tablas <code>Evidence</code> y{" "}
                <code>EvidencePhoto</code> (PostgreSQL).
              </span>
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
                icon={<PlusIcon size={16} />}
              >
                {isSubmitting
                  ? "Guardando en base de datos..."
                  : "Guardar en Banco de Evidencias"}
              </Button>
            </div>
          </form>
        </div>

        {/* Columna derecha: Previsualizador en vivo de Correo de Agradecimiento */}
        <aside
          className="asisco-evidences-preview-card"
          aria-label="Vista previa en correo de agradecimiento"
        >
          <div className="asisco-evidences-preview-card__top">
            <Badge variant="enviado">Vista Previa · Plantilla de Correo</Badge>
            <span className="asisco-evidences-preview-card__hint">
              Así verán esta evidencia los donadores
            </span>
          </div>

          <div className="asisco-email-mockup">
            <div className="asisco-email-mockup__header">
              <span className="asisco-email-mockup__org">
                FUNDACIÓN ASISCO UP · MANIZALES
              </span>
              <h3 className="asisco-email-mockup__subject">
                ¡Gracias por hacer parte del cambio!
              </h3>
            </div>

            <div className="asisco-email-mockup__photo-box">
              {currentPreviewSrc ? (
                <img
                  src={currentPreviewSrc}
                  alt="Vista previa de evidencia"
                  className="asisco-email-mockup__img"
                />
              ) : (
                <div className="asisco-email-mockup__placeholder">
                  <CameraIcon size={30} />
                  <span>La fotografía subida aparecerá aquí</span>
                </div>
              )}
            </div>

            <div className="asisco-email-mockup__body">
              <span className="asisco-email-mockup__date">
                {formatEvidenceDate(fechaRegistro)}
              </span>
              <p className="asisco-email-mockup__evidence-desc">
                {descripcion.trim() ||
                  "Aquí se mostrará la descripción de la actividad o logro alcanzado gracias a los aportes de nuestros benefactores y padrinos."}
              </p>
              <div className="asisco-email-mockup__signature">
                Con gratitud, <strong>Equipo ASISCO Manizales</strong>
              </div>
            </div>
          </div>
        </aside>
      </section>

      {/* Galería del Banco de Evidencias */}
      <section
        className="asisco-evidences-gallery-section"
        aria-label="Galería del banco de evidencias"
      >
        <div className="asisco-certs-page__toolbar">
          <div>
            <h2 className="asisco-evidences-gallery__heading">
              Repositorio del Banco de Evidencias ({filteredEvidences.length})
            </h2>
            <p className="asisco-evidences-gallery__subheading">
              Fotografías con descripción almacenadas en la base de datos listas
              para reutilizar en envíos de agradecimiento.
            </p>
          </div>

          <SearchInput
            value={searchQuery}
            onChange={setSearchQuery}
            placeholder="Buscar evidencia por descripción..."
          />
        </div>

        {loading ? (
          <div className="asisco-donors-table__empty">
            <p>Cargando banco de evidencias desde la base de datos...</p>
          </div>
        ) : filteredEvidences.length === 0 ? (
          <div className="asisco-evidences-empty">
            <div className="asisco-evidences-empty__icon">
              <CameraIcon size={32} />
            </div>
            <h3 className="asisco-evidences-empty__title">
              {searchQuery
                ? "No se encontraron evidencias con ese criterio"
                : "Aún no hay evidencias registradas en el banco"}
            </h3>
            <p className="asisco-evidences-empty__desc">
              Usa el formulario superior para subir la primera fotografía con su
              descripción a la base de datos.
            </p>
          </div>
        ) : (
          <div className="asisco-evidences-grid">
            {filteredEvidences.map((ev) => {
              const photoUrl = resolveEvidencePhotoUrl(ev);
              const dateLabel = formatEvidenceDate(
                ev.fecha_registro || ev.createdAt,
              );

              return (
                <article key={ev.id} className="asisco-evidence-item">
                  <div className="asisco-evidence-item__media">
                    {photoUrl ? (
                      <img
                        src={photoUrl}
                        alt={ev.descripcion || "Evidencia ASISCO"}
                        className="asisco-evidence-item__img"
                        loading="lazy"
                      />
                    ) : (
                      <div className="asisco-evidence-item__no-photo">
                        <CameraIcon size={28} />
                        <span>Sin fotografía</span>
                      </div>
                    )}
                    <div className="asisco-evidence-item__badges">
                      <Badge variant="enviado">En BD</Badge>
                      <span className="asisco-evidence-item__date">
                        {dateLabel}
                      </span>
                    </div>
                  </div>

                  <div className="asisco-evidence-item__content">
                    <p className="asisco-evidence-item__desc">
                      {ev.descripcion}
                    </p>
                  </div>

                  <footer className="asisco-evidence-item__actions">
                    <Button
                      variant="subtle"
                      size="sm"
                      icon={<MailStepIcon size={15} />}
                      onClick={() => handleOpenPreviewModal(ev)}
                    >
                      Correo de agradecimiento
                    </Button>
                    <div className="asisco-evidence-item__secondary-actions">
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => handleOpenEditModal(ev)}
                      >
                        Editar
                      </Button>
                      <Button
                        variant="link"
                        size="sm"
                        onClick={() => onDeleteEvidence?.(ev.id)}
                      >
                        Eliminar
                      </Button>
                    </div>
                  </footer>
                </article>
              );
            })}
          </div>
        )}
      </section>

      {/* Modal: Previsualizar y enviar correo de agradecimiento con esta evidencia */}
      {previewEvidence && (
        <NativeModalDialog
          titleId={previewModalTitleId}
          onClose={() => setPreviewEvidence(null)}
        >
          <header className="asisco-modal__header">
            <div>
              <h3 id={previewModalTitleId} className="asisco-modal__title">
                Plantilla de Correo de Agradecimiento
              </h3>
              <p className="asisco-modal__subtitle">
                Evidencia seleccionada del banco para envío a donadores
              </p>
            </div>
            <button
              type="button"
              className="asisco-modal__close"
              onClick={() => setPreviewEvidence(null)}
              aria-label="Cerrar vista previa"
            >
              ✕
            </button>
          </header>

          <div className="asisco-modal__form">
            <div className="asisco-email-mockup">
              <div className="asisco-email-mockup__header">
                <span className="asisco-email-mockup__org">
                  FUNDACIÓN ASISCO UP · MANIZALES
                </span>
                <h4 className="asisco-email-mockup__subject">
                  ¡Gracias por hacer parte del cambio!
                </h4>
              </div>

              {resolveEvidencePhotoUrl(previewEvidence) && (
                <div className="asisco-email-mockup__photo-box">
                  <img
                    src={resolveEvidencePhotoUrl(previewEvidence)}
                    alt="Evidencia de impacto"
                    className="asisco-email-mockup__img"
                  />
                </div>
              )}

              <div className="asisco-email-mockup__body">
                <span className="asisco-email-mockup__date">
                  {formatEvidenceDate(
                    previewEvidence.fecha_registro || previewEvidence.createdAt,
                  )}
                </span>
                <p className="asisco-email-mockup__evidence-desc">
                  {previewEvidence.descripcion}
                </p>
              </div>
            </div>

            {donors.length > 0 && (
              <div
                className="asisco-modal__field"
                style={{ marginTop: "14px" }}
              >
                <label
                  className="asisco-modal__label"
                  htmlFor="thankyou-donor-select"
                >
                  Enviar correo de agradecimiento con esta evidencia a un
                  donante
                </label>
                <select
                  id="thankyou-donor-select"
                  className="asisco-modal__select"
                  value={selectedDonorIdForEmail}
                  onChange={(e) => setSelectedDonorIdForEmail(e.target.value)}
                >
                  <option value="">Selecciona un donante...</option>
                  {donors.map((d) => (
                    <option key={d.id} value={d.id}>
                      {d.nombre_razon_social || d.nombre_completo} (
                      {d.correo || d.numero_documento})
                    </option>
                  ))}
                </select>
              </div>
            )}

            <footer className="asisco-modal__footer">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreviewEvidence(null)}
              >
                Cerrar
              </Button>
              {donors.length > 0 && (
                <Button
                  type="button"
                  variant="primary"
                  disabled={isSendingThankYou || !selectedDonorIdForEmail}
                  onClick={handleSendGenericThankYouEmail}
                >
                  {isSendingThankYou
                    ? "Enviando..."
                    : "Enviar correo de agradecimiento"}
                </Button>
              )}
            </footer>
          </div>
        </NativeModalDialog>
      )}

      {/* Modal: Editar evidencia existente */}
      {editingEvidence && (
        <NativeModalDialog
          titleId={editModalTitleId}
          onClose={() => setEditingEvidence(null)}
        >
          <header className="asisco-modal__header">
            <div>
              <h3 id={editModalTitleId} className="asisco-modal__title">
                Editar Evidencia del Banco
              </h3>
              <p className="asisco-modal__subtitle">
                Actualiza la descripción o la fotografía en la base de datos
              </p>
            </div>
            <button
              type="button"
              className="asisco-modal__close"
              onClick={() => setEditingEvidence(null)}
              aria-label="Cerrar edición de evidencia"
            >
              ✕
            </button>
          </header>

          <form
            className="asisco-modal__form"
            onSubmit={handleSubmitEditEvidence}
          >
            <div className="asisco-modal__field">
              <label className="asisco-modal__label">Fotografía actual</label>
              <input
                ref={editFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                className="asisco-evidences-form__file-input"
                onChange={(e) => processSelectedFile(e.target.files?.[0], true)}
              />
              <div className="asisco-evidences-selected-photo">
                {editPhotoUrl ? (
                  <img
                    src={editPhotoUrl}
                    alt="Evidencia actual"
                    className="asisco-evidences-selected-photo__img"
                  />
                ) : (
                  <div className="asisco-evidence-item__no-photo">
                    <CameraIcon size={24} />
                  </div>
                )}
                <div className="asisco-evidences-selected-photo__meta">
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => editFileInputRef.current?.click()}
                  >
                    Reemplazar fotografía
                  </Button>
                </div>
              </div>
            </div>

            <div className="asisco-modal__field">
              <label
                className="asisco-modal__label"
                htmlFor="edit-evidence-desc"
              >
                Descripción *
              </label>
              <textarea
                id="edit-evidence-desc"
                rows={4}
                className="asisco-modal__textarea"
                value={editDescripcion}
                onChange={(e) => setEditDescripcion(e.target.value)}
                required
              />
            </div>

            <div className="asisco-modal__field">
              <label
                className="asisco-modal__label"
                htmlFor="edit-evidence-date"
              >
                Fecha
              </label>
              <input
                id="edit-evidence-date"
                type="date"
                className="asisco-modal__input"
                value={editFecha}
                onChange={(e) => setEditFecha(e.target.value)}
              />
            </div>

            <footer className="asisco-modal__footer">
              <Button
                type="button"
                variant="outline"
                onClick={() => setEditingEvidence(null)}
              >
                Cancelar
              </Button>
              <Button type="submit" variant="primary" disabled={isUpdating}>
                {isUpdating ? "Guardando cambios..." : "Actualizar evidencia"}
              </Button>
            </footer>
          </form>
        </NativeModalDialog>
      )}
    </div>
  );
};

export default EvidencesPage;

import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import Badge from "../../../components/ui/Badge.jsx";
import Button from "../../../components/ui/Button.jsx";
import {
  CameraIcon,
  CheckCircleIcon,
  MailStepIcon,
  PlusIcon,
} from "../../../components/ui/Icons.jsx";
import KpiCard from "../../../components/ui/KpiCard.jsx";
import Pagination from "../../../components/ui/Pagination.jsx";
import SearchInput from "../../../components/ui/SearchInput.jsx";
import { NativeModalDialog } from "../../donations/components/DonorActionModals.jsx";
import { usePaginatedResource } from "../hooks/usePaginatedResource.js";
import {
  fetchEvidencesPage,
  fetchEvidencesStats,
  fetchDonorsPage,
} from "../services/adminApi.js";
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
  const dateOnlyMatch = str.match(/^(\d{4})-(\d{2})-(\d{2})$/);
  if (dateOnlyMatch) {
    const [, y, m, d] = dateOnlyMatch;
    return new Date(Number(y), Number(m) - 1, Number(d), 12, 0, 0);
  }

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
 * Utiliza paginación en backend vía usePaginatedResource y búsqueda debounce por descripción.
 */
const EvidencesPage = ({
  evidences: fallbackEvidences = [],
  donors: propDonors = [],
  loading: externalLoading = false,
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

  // Estado del formulario de subida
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

  // Buscador de la galería con debounce automático vía usePaginatedResource
  const [searchQuery, setSearchQuery] = useState("");

  const filters = useMemo(() => {
    const f = {};
    if (searchQuery.trim()) {
      f.search = searchQuery.trim();
    }
    return f;
  }, [searchQuery]);

  const {
    data: paginatedData,
    page,
    limit,
    total,
    totalPages,
    setPage,
    setLimit,
    isLoading: isResourceLoading,
    refetch,
  } = usePaginatedResource(fetchEvidencesPage, {
    initialLimit: 20,
    filters,
  });

  // Métricas de evidencias desde endpoint /evidences/stats
  const [stats, setStats] = useState({
    total: 0,
    total_fotos: 0,
  });

  const loadStats = useCallback(async () => {
    try {
      const res = await fetchEvidencesStats();
      const s = res?.data || res || {};
      setStats({
        total: Number(s.total ?? 0),
        total_fotos: Number(s.total_fotos ?? 0),
      });
    } catch {
      if (Array.isArray(fallbackEvidences) && fallbackEvidences.length > 0) {
        setStats({
          total: fallbackEvidences.length,
          total_fotos: fallbackEvidences.reduce((acc, ev) => {
            const count = Array.isArray(ev.photos)
              ? ev.photos.length
              : ev.url_foto
                ? 1
                : 0;
            return acc + count;
          }, 0),
        });
      }
    }
  }, [fallbackEvidences]);

  useEffect(() => {
    loadStats();
  }, [loadStats]);

  // Lista de donantes para selector de correo de agradecimiento
  const [availableDonors, setAvailableDonors] = useState(propDonors);
  useEffect(() => {
    if (propDonors && propDonors.length > 0) {
      setAvailableDonors(propDonors);
    } else {
      fetchDonorsPage({ limit: 50 })
        .then((res) => {
          const list = Array.isArray(res?.data) ? res.data : (Array.isArray(res) ? res : []);
          if (list.length > 0) setAvailableDonors(list);
        })
        .catch(() => {});
    }
  }, [propDonors]);

  // Modal de previsualización de correo de agradecimiento
  const [previewEvidence, setPreviewEvidence] = useState(null);
  const [selectedDonorIdForEmail, setSelectedDonorIdForEmail] = useState("");
  const [isSendingThankYou, setIsSendingThankYou] = useState(false);

  // Modal de edición de evidencia
  const [editingEvidence, setEditingEvidence] = useState(null);
  const [editDescripcion, setEditDescripcion] = useState("");
  const [editFecha, setEditFecha] = useState("");
  const [editFileBase64, setEditFileBase64] = useState("");
  const [editFileName, setEditFileName] = useState("");
  const [editContentType, setEditContentType] = useState("");
  const [editPhotoUrl, setEditPhotoUrl] = useState("");
  const [isUpdating, setIsUpdating] = useState(false);

  const displayedEvidences =
    Array.isArray(paginatedData) && paginatedData.length > 0
      ? paginatedData
      : (paginatedData?.length === 0 && total === 0 && fallbackEvidences.length > 0
          ? fallbackEvidences
          : paginatedData || []);

  const isLoading = isResourceLoading || externalLoading;

  // Procesamiento de archivo de imagen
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

  // Guardar nueva evidencia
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

      setDescripcion("");
      setFechaRegistro(getTodayIsoDate());
      handleClearSelectedPhoto();
      refetch();
      loadStats();
    } catch (err) {
      setFormError(
        err?.message ||
          "Ocurrió un error al guardar la evidencia en la base de datos.",
      );
    } finally {
      setIsSubmitting(false);
    }
  };

  // Modal de edición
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
      }

      await onUpdateEvidence?.(editingEvidence.id, updatePayload);
      setEditingEvidence(null);
      refetch();
      loadStats();
    } catch (err) {
      onNotify?.(err?.message || "No se pudo actualizar la evidencia.");
    } finally {
      setIsUpdating(false);
    }
  };

  const handleDelete = async (evidenceId) => {
    if (window.confirm("¿Eliminar esta evidencia del banco?")) {
      await onDeleteEvidence?.(evidenceId);
      refetch();
      loadStats();
    }
  };

  // Modal de agradecimiento
  const handleOpenPreviewModal = (ev) => {
    setPreviewEvidence(ev);
    const defaultDonor = availableDonors[0];
    setSelectedDonorIdForEmail(defaultDonor ? String(defaultDonor.id) : "");
  };

  const handleSendThankYouEmail = async () => {
    if (!previewEvidence) return;
    if (!selectedDonorIdForEmail) {
      onNotify?.("Selecciona un donante para enviar el agradecimiento.");
      return;
    }

    const donor = availableDonors.find(
      (d) => String(d.id) === String(selectedDonorIdForEmail),
    );
    const donorName =
      donor?.nombre_razon_social ||
      donor?.nombre_completo ||
      donor?.nombre ||
      "Benefactor solidario";
    const donorEmail = donor?.correo || donor?.email || "donante@ejemplo.com";
    const photoUrl = resolveEvidencePhotoUrl(previewEvidence);

    setIsSendingThankYou(true);
    try {
      const messagePayload = {
        donante_id: selectedDonorIdForEmail,
        donor,
        tipo_canal: "EMAIL",
        asunto:
          "¡Gracias por tu apoyo solidario! Mira el impacto de tu contribución — ASISCO",
        cuerpo: `Hola ${donorName},\n\nQueremos compartirte una evidencia del trabajo comunitario que hacemos posible gracias a donantes como tú:\n\n"${previewEvidence.descripcion}"\n\nFecha de la actividad: ${formatEvidenceDate(previewEvidence.fecha_registro || previewEvidence.createdAt)}\n${photoUrl ? `Fotografía: ${photoUrl}\n` : ""}\nDesde la Asociación de Interés Social Comunitario ASISCO te enviamos nuestro más sincero agradecimiento.\n\nCon gratitud,\nEquipo ASISCO`,
      };

      await onSendMessage?.(messagePayload);
      setPreviewEvidence(null);
      onNotify?.(
        `Correo de agradecimiento registrado y enviado a ${donorName} (${donorEmail}).`,
      );
    } catch (err) {
      onNotify?.(
        err?.message ||
          "No se pudo registrar el correo de agradecimiento en la bitácora.",
      );
    } finally {
      setIsSendingThankYou(false);
    }
  };

  return (
    <div className="asisco-evidences-page">
      {/* Encabezado */}
      <header className="asisco-evidences-page__header">
        <div>
          <h1 className="asisco-certs-page__title">Banco de Evidencias</h1>
          <p className="asisco-certs-page__subtitle">
            Sube y gestiona fotografías con descripciones del impacto comunitario
            (Evidence / EvidencePhoto) para alimentar los correos de agradecimiento.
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
            Nueva fotografía de evidencia
          </Button>
        </div>
      </header>

      {/* Tarjetas KPI desde /evidences/stats */}
      <section
        className="asisco-evidences-page__kpis"
        aria-label="Métricas del banco de evidencias"
      >
        <KpiCard
          value={String(stats.total)}
          label="Total evidencias en banco"
          sublabel="Registros de actividades comunitarias"
          tone="primary"
        />
        <KpiCard
          value={String(stats.total_fotos)}
          label="Fotografías almacenadas"
          sublabel="Imágenes disponibles para agradecimientos"
          tone="teal"
        />
        <KpiCard
          value="100% PostgreSQL"
          label="Persistencia directa en BD"
          sublabel="Sin intermediarios locales"
          tone="amber"
        />
      </section>

      {/* Formulario de subida de nueva evidencia */}
      <section
        ref={formSectionRef}
        className="asisco-evidences-upload-card"
        aria-labelledby="upload-evidence-heading"
      >
        <div className="asisco-evidences-upload-card__main">
          <div className="asisco-evidences-upload-card__header">
            <div>
              <h2
                id="upload-evidence-heading"
                className="asisco-evidences-upload-card__title"
              >
                Subir nueva fotografía con descripción al banco
              </h2>
              <p className="asisco-evidences-upload-card__subtitle">
                Guarda la fotografía con una breve descripción del impacto.
              </p>
            </div>

            <div className="asisco-evidences-mode-toggle">
              <button
                type="button"
                className={`asisco-evidences-mode-btn ${
                  uploadMode === "file" ? "is-active" : ""
                }`}
                onClick={() => setUploadMode("file")}
              >
                Subir archivo
              </button>
              <button
                type="button"
                className={`asisco-evidences-mode-btn ${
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
                placeholder="Describe la actividad o el impacto logrado en esta jornada..."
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

            <div className="asisco-evidences-form__actions">
              <Button
                type="submit"
                variant="primary"
                disabled={isSubmitting}
                icon={<CheckCircleIcon size={16} />}
              >
                {isSubmitting
                  ? "Guardando en BD..."
                  : "Guardar fotografía en banco de evidencias"}
              </Button>
            </div>
          </form>
        </div>

        {/* Panel lateral con instrucciones */}
        <aside className="asisco-evidences-upload-card__sidebar">
          <div className="asisco-evidences-guide">
            <h3 className="asisco-evidences-guide__title">
              ¿Cómo funciona el Banco de Evidencias?
            </h3>
            <ul className="asisco-evidences-guide__list">
              <li>
                <strong>Fotografías genuinas:</strong> Capturan jornadas,
                talleres y entregas comunitarias en Manizales.
              </li>
              <li>
                <strong>Almacenamiento seguro:</strong> Persisten en la tabla
                <code>Evidence</code> y <code>EvidencePhoto</code> de PostgreSQL.
              </li>
              <li>
                <strong>Agradecimiento con un clic:</strong> Cada evidencia en
                la galería permite redactar y enviar un correo con su fotografía
                a cualquier donante registrado.
              </li>
            </ul>
          </div>
        </aside>
      </section>

      {/* Galería del Banco de Evidencias con paginación en el servidor */}
      <section
        className="asisco-evidences-gallery-section"
        aria-label="Galería del banco de evidencias"
      >
        <div className="asisco-certs-page__toolbar">
          <div>
            <h2 className="asisco-evidences-gallery__heading">
              Repositorio del Banco de Evidencias ({total})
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

        {isLoading && displayedEvidences.length === 0 ? (
          <div className="asisco-donors-table__empty">
            <p>Cargando banco de evidencias desde la base de datos...</p>
          </div>
        ) : displayedEvidences.length === 0 ? (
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
          <>
            <div className="asisco-evidences-grid">
              {displayedEvidences.map((ev) => {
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
                          onClick={() => handleDelete(ev.id)}
                        >
                          Eliminar
                        </Button>
                      </div>
                    </footer>
                  </article>
                );
              })}
            </div>

            {/* Componente accesible de paginación */}
            <Pagination
              page={page}
              limit={limit}
              total={total}
              totalPages={totalPages}
              onPageChange={setPage}
              onLimitChange={setLimit}
            />
          </>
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
            <div className="asisco-modal__field">
              <label
                className="asisco-modal__label"
                htmlFor="preview-donor-select"
              >
                Seleccionar Donante Destinatario *
              </label>
              <select
                id="preview-donor-select"
                className="asisco-modal__select"
                value={selectedDonorIdForEmail}
                onChange={(e) => setSelectedDonorIdForEmail(e.target.value)}
              >
                <option value="">Selecciona un donante registrado...</option>
                {availableDonors.map((d) => (
                  <option key={d.id} value={d.id}>
                    {d.nombre_razon_social || d.nombre_completo || d.nombre} (
                    {d.correo || d.numero_documento})
                  </option>
                ))}
              </select>
            </div>

            <div className="asisco-evidence-email-preview">
              <div className="asisco-evidence-email-preview__header">
                <strong>Asunto:</strong> ¡Gracias por tu apoyo solidario! Mira el
                impacto de tu contribución — ASISCO
              </div>
              <div className="asisco-evidence-email-preview__body">
                <p>
                  Hola{" "}
                  <strong>
                    {availableDonors.find(
                      (d) => String(d.id) === String(selectedDonorIdForEmail),
                    )?.nombre_razon_social ||
                      availableDonors.find(
                        (d) => String(d.id) === String(selectedDonorIdForEmail),
                      )?.nombre ||
                      "Donante"}
                  </strong>
                  ,
                </p>
                <p>
                  Queremos compartirte una evidencia del trabajo comunitario que
                  hacemos posible gracias a donantes como tú:
                </p>
                <blockquote className="asisco-evidence-email-preview__quote">
                  "{previewEvidence.descripcion}"
                </blockquote>
                {resolveEvidencePhotoUrl(previewEvidence) && (
                  <div className="asisco-evidence-email-preview__img-wrap">
                    <img
                      src={resolveEvidencePhotoUrl(previewEvidence)}
                      alt="Evidencia adjunta"
                      className="asisco-evidence-email-preview__img"
                    />
                  </div>
                )}
                <p>
                  Fecha de la jornada:{" "}
                  {formatEvidenceDate(
                    previewEvidence.fecha_registro || previewEvidence.createdAt,
                  )}
                </p>
                <p>
                  Con gratitud,
                  <br />
                  <strong>Equipo ASISCO</strong> · Manizales, Caldas
                </p>
              </div>
            </div>

            <footer className="asisco-modal__footer">
              <Button
                type="button"
                variant="outline"
                onClick={() => setPreviewEvidence(null)}
              >
                Cerrar
              </Button>
              <Button
                type="button"
                variant="primary"
                disabled={!selectedDonorIdForEmail || isSendingThankYou}
                onClick={handleSendThankYouEmail}
                icon={<MailStepIcon size={15} />}
              >
                {isSendingThankYou
                  ? "Registrando envío..."
                  : "Registrar y enviar correo"}
              </Button>
            </footer>
          </div>
        </NativeModalDialog>
      )}

      {/* Modal de edición de evidencia existente */}
      {editingEvidence && (
        <NativeModalDialog
          titleId={editModalTitleId}
          onClose={() => setEditingEvidence(null)}
        >
          <header className="asisco-modal__header">
            <div>
              <h3 id={editModalTitleId} className="asisco-modal__title">
                Editar evidencia
              </h3>
              <p className="asisco-modal__subtitle">
                Actualiza la descripción o la fecha de la actividad comunitaria
              </p>
            </div>
            <button
              type="button"
              className="asisco-modal__close"
              onClick={() => setEditingEvidence(null)}
              aria-label="Cerrar edición"
            >
              ✕
            </button>
          </header>

          <form
            className="asisco-modal__form"
            onSubmit={handleSubmitEditEvidence}
          >
            {/* Foto actual / reemplazo */}
            <div className="asisco-modal__field">
              <label className="asisco-modal__label">Fotografía</label>
              <input
                ref={editFileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp,image/gif"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  processSelectedFile(file, true);
                }}
                className="asisco-evidences-form__file-input"
                id="edit-evidence-photo-file-input"
              />
              <div className="asisco-evidences-selected-photo">
                {editPhotoUrl ? (
                  <img
                    src={editPhotoUrl}
                    alt="Vista previa de la evidencia"
                    className="asisco-evidences-selected-photo__img"
                  />
                ) : (
                  <div className="asisco-evidence-item__no-photo">
                    <CameraIcon size={24} />
                    <span>Sin foto</span>
                  </div>
                )}
                <div className="asisco-evidences-selected-photo__meta">
                  <p className="asisco-evidences-selected-photo__name">
                    {editFileName || "Fotografía actual"}
                  </p>
                  <Button
                    type="button"
                    variant="outline"
                    size="sm"
                    onClick={() => editFileInputRef.current?.click()}
                  >
                    Reemplazar foto
                  </Button>
                </div>
              </div>
            </div>

            {/* Descripción */}
            <div className="asisco-modal__field">
              <label
                className="asisco-modal__label"
                htmlFor="edit-evidence-description"
              >
                Descripción *
              </label>
              <textarea
                id="edit-evidence-description"
                rows={4}
                className="asisco-modal__textarea"
                value={editDescripcion}
                onChange={(e) => setEditDescripcion(e.target.value)}
                required
              />
            </div>

            {/* Fecha */}
            <div className="asisco-modal__field" style={{ maxWidth: "240px" }}>
              <label
                className="asisco-modal__label"
                htmlFor="edit-evidence-date"
              >
                Fecha de la evidencia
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
              <Button
                type="submit"
                variant="primary"
                disabled={isUpdating}
              >
                {isUpdating ? "Guardando..." : "Guardar cambios"}
              </Button>
            </footer>
          </form>
        </NativeModalDialog>
      )}
    </div>
  );
};

export default EvidencesPage;

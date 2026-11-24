import React from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import { useAuth } from '../../auth/context/AuthContext.jsx';
import {
  isUserAdmin,
  isUserRevisorFiscal,
} from '../../auth/constants/roles.js';
import { getStoredSignersConfig } from '../data/certificatesMock.js';
import { downloadTaxCertificatePdf } from '../utils/taxCertificatePdfGenerator.js';
import './CertificatesTable.css';

const CertificatesTable = ({
  certificates = [],
  isLoading = false,
  onActionClick,
  onDeleteCertificate,
}) => {
  const { user } = useAuth();
  const isAdmin = isUserAdmin(user);
  const isRevisor = isUserRevisorFiscal(user);

  const handleDownloadSignedPdf = (cert) => {
    const signersConfig = getStoredSignersConfig();
    downloadTaxCertificatePdf({
      consecutivo:
        cert.numero ||
        cert.numero_consecutivo ||
        cert.consecutivoAsignar ||
        'CERT-ASISCO',
      periodo: cert.periodo || cert.anio_gravable || new Date().getFullYear(),
      fechaDonacion: cert.fechaDonacion || cert.fecha_emision || cert.createdAt,
      fechaFirma: cert.fecha_firma || cert.updatedAt || new Date().toISOString(),
      donorName: cert.donante || 'Donante ASISCO',
      donorDocType: cert.tipoDocumento || 'CC',
      donorDocNumber: cert.documentoCompleto || cert.documentoMasked || '',
      donationType: cert.tipo === 'Especie' ? 'Especie' : 'Dinero',
      amount: cert.valorNumerico || cert.monto_total || 0,
      inKindDescription: cert.descripcionBienes || '',
      accountId: cert.cuentaId || 'davivienda-corriente',
      verificationCode:
        cert.codigoVerificacion || `ASC-${cert.numero || 'CERT'}`,
      isSigned: true,
      nombreContador:
        cert.nombre_contador || signersConfig.revisorFiscal.nombre,
      cedulaContador:
        cert.cedula_contador || signersConfig.revisorFiscal.cedulaPlaceholder,
      tarjetaProfesionalContador:
        cert.tarjeta_profesional_contador ||
        signersConfig.revisorFiscal.tarjetaProfesionalPlaceholder,
      firmaContadorImagen:
        cert.firma_contador_imagen || signersConfig.revisorFiscal.firmaImagen,
      urlArchivo: cert.url_archivo,
      signersConfig,
    });
  };

  const handleConfirmDelete = (cert) => {
    const label = cert.numero || cert.numero_consecutivo || cert.donante || 'este certificado';
    if (window.confirm(`¿Deseas eliminar el certificado ${label}? Esta acción no se puede deshacer.`)) {
      onDeleteCertificate?.(cert);
    }
  };

  if (isLoading) {
    return (
      <div className="asisco-cert-table__empty">
        <p>Cargando certificados tributarios...</p>
      </div>
    );
  }

  if (certificates.length === 0) {
    return (
      <div className="asisco-cert-table__empty">
        <p>
          No se encontraron certificados que coincidan con los filtros
          seleccionados.
        </p>
      </div>
    );
  }

  return (
    <div
      className="asisco-cert-table-wrapper"
      tabIndex={0}
      role="region"
      aria-label="Tabla de certificados de donación"
    >
      <table className="asisco-cert-table">
        <thead>
          <tr>
            <th scope="col">NÚMERO</th>
            <th scope="col">DONANTE</th>
            <th scope="col">TIPO</th>
            <th scope="col">VALOR O BIENES</th>
            <th scope="col">PERIODO</th>
            <th scope="col">ESTADO</th>
            <th scope="col" aria-label="Acciones">
              ACCIONES
            </th>
          </tr>
        </thead>
        <tbody>
          {certificates.map((cert) => {
            const isSigned = Boolean(
              cert.firmado_por_contador ||
                cert.firmado_revisor_fiscal ||
                cert.estado === 'expedido' ||
                cert.estado === 'enviado'
            );

            return (
              <tr key={cert.id}>
                <td className="asisco-cert-table__num">
                  {cert.numero ||
                    cert.numero_consecutivo ||
                    cert.consecutivo_anual ||
                    '—'}
                </td>
                <th scope="row" className="asisco-cert-table__donor">
                  <span className="asisco-cert-table__donor-name">
                    {cert.donante}
                  </span>
                  <span className="asisco-cert-table__donor-doc">
                    {cert.documentoMasked || cert.documentoCompleto}
                  </span>
                </th>
                <td className="asisco-cert-table__type">{cert.tipo}</td>
                <td className="asisco-cert-table__value">{cert.valorOBienes}</td>
                <td className="asisco-cert-table__period">{cert.periodo}</td>
                <td className="asisco-cert-table__status">
                  <Badge variant={isSigned ? 'activo' : cert.estado}>
                    {isSigned
                      ? 'Firmado RF'
                      : cert.estadoLabel || 'Pendiente firma RF'}
                  </Badge>
                </td>
                <td className="asisco-cert-table__action">
                  <div className="asisco-cert-table__action-group">
                    {isRevisor && (
                      isSigned ? (
                        <Button
                          variant="outline"
                          size="sm"
                          onClick={() => handleDownloadSignedPdf(cert)}
                        >
                          Ver / Descargar
                        </Button>
                      ) : (
                        <Button
                          variant="link"
                          size="sm"
                          onClick={() => onActionClick?.(cert)}
                        >
                          Revisar y Firmar
                        </Button>
                      )
                    )}

                    {isAdmin && !isRevisor && (
                      <>
                        {isSigned && (
                          <Button
                            variant="outline"
                            size="sm"
                            onClick={() => handleDownloadSignedPdf(cert)}
                          >
                            Descargar PDF
                          </Button>
                        )}
                        {onDeleteCertificate && (
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => handleConfirmDelete(cert)}
                          >
                            Eliminar
                          </Button>
                        )}
                      </>
                    )}
                  </div>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
};

export default CertificatesTable;

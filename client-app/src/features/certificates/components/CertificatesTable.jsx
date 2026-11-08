import React from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
// [SEGURIDAD RBAC]: Importación lista para restringir el botón de firma al Revisor Fiscal
import { useAuth } from '../../auth/context/AuthContext.jsx';
import './CertificatesTable.css';

const CertificatesTable = ({
  certificates = [],
  isLoading = false,
  onActionClick,
  onSignCertificate,
  onDeleteCertificate,
}) => {
  // [SEGURIDAD RBAC]: Cuando se active la seguridad por roles, descomentar `canSignCertificate = isRevisorFiscal`
  // para que únicamente el Revisor Fiscal vea y ejecute la acción de "Firmar RF".
  const { isRevisorFiscal } = useAuth();
  const canSignCertificate = true; /* isRevisorFiscal; */

  if (isLoading) {
    return (
      <div className="asisco-cert-table__empty">
        <p>Cargando certificados tributarios desde la base de datos...</p>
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
          {certificates.map((cert) => (
            <tr key={cert.id}>
              <td className="asisco-cert-table__num">
                {cert.numero || cert.consecutivo_anual || '—'}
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
                <Badge variant={cert.estado}>{cert.estadoLabel}</Badge>
              </td>
              <td className="asisco-cert-table__action">
                <div className="asisco-cert-table__action-group">
                  <Button
                    variant="link"
                    size="sm"
                    onClick={() => onActionClick?.(cert)}
                  >
                    {cert.accionPrincipal || 'Ver / Emitir'}
                  </Button>

                  {!cert.firmado_revisor_fiscal &&
                    cert.dbId &&
                    canSignCertificate &&
                    onSignCertificate && (
                      <Button
                        variant="outline"
                        size="sm"
                        onClick={() => onSignCertificate(cert)}
                      >
                        Firmar RF
                      </Button>
                    )}

                  {cert.dbId && onDeleteCertificate && (
                    <Button
                      variant="ghost"
                      size="sm"
                      onClick={() => onDeleteCertificate(cert)}
                    >
                      Eliminar
                    </Button>
                  )}
                </div>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default CertificatesTable;

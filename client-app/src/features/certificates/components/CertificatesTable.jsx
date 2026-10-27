import React from 'react';
import Badge from '../../../components/ui/Badge.jsx';
import Button from '../../../components/ui/Button.jsx';
import './CertificatesTable.css';

const CertificatesTable = ({ certificates = [], onActionClick }) => {
  if (certificates.length === 0) {
    return (
      <div className="asisco-cert-table__empty">
        <p>No se encontraron certificados que coincidan con los filtros seleccionados.</p>
      </div>
    );
  }

  return (
    <div className="asisco-cert-table-wrapper">
      <table className="asisco-cert-table">
        <thead>
          <tr>
            <th>NÚMERO</th>
            <th>DONANTE</th>
            <th>TIPO</th>
            <th>VALOR O BIENES</th>
            <th>PERIODO</th>
            <th>ESTADO</th>
            <th aria-label="Acciones" />
          </tr>
        </thead>
        <tbody>
          {certificates.map((cert) => (
            <tr key={cert.id}>
              <td className="asisco-cert-table__num">
                {cert.numero ? cert.numero : '—'}
              </td>
              <td className="asisco-cert-table__donor">
                <span className="asisco-cert-table__donor-name">{cert.donante}</span>
                <span className="asisco-cert-table__donor-doc">{cert.documentoMasked}</span>
              </td>
              <td className="asisco-cert-table__type">{cert.tipo}</td>
              <td className="asisco-cert-table__value">{cert.valorOBienes}</td>
              <td className="asisco-cert-table__period">{cert.periodo}</td>
              <td className="asisco-cert-table__status">
                <Badge variant={cert.estado}>{cert.estadoLabel}</Badge>
              </td>
              <td className="asisco-cert-table__action">
                <Button
                  variant="link"
                  size="sm"
                  onClick={() => onActionClick(cert)}
                >
                  {cert.accionPrincipal}
                </Button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
};

export default CertificatesTable;

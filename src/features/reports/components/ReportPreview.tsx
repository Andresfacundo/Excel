import type { MonthSummaryModel } from '../monthSummary'
import type { StatementModel } from '../statementData'
import styles from '../reports.module.css'

type PreviewProps =
  | { kind: 'statement'; model: StatementModel }
  | { kind: 'month'; model: MonthSummaryModel }

function Header({ lines, title, generated }: { lines: string[]; title: string; generated: string }) {
  return (
    <>
      <header className={styles.paperHead}>
        <strong>{lines[0] ?? 'Tu nombre o negocio'}</strong>
        {lines.length > 1 && <span>{lines.slice(1).join(' · ')}</span>}
      </header>
      <h3 className={styles.paperTitle}>{title}</h3>
      <p className={styles.paperSub}>{generated}</p>
    </>
  )
}

/**
 * Vista previa del documento. Se arma con el mismo modelo que usa el PDF, asi
 * que lo que se ve aqui son exactamente las cifras que van a salir impresas.
 * Siempre es blanco con tinta oscura, como el papel, aun con el tema oscuro.
 */
export function ReportPreview(props: PreviewProps) {
  if (props.kind === 'month') {
    const { model } = props
    return (
      <article className={styles.paper} aria-label="Vista previa del PDF">
        <Header lines={model.issuerLines} title={model.title} generated={model.generatedLabel} />
        <table className={styles.paperTable}>
          <thead>
            <tr>
              <th scope="col">Persona</th>
              <th scope="col">Objetivo</th>
              <th scope="col">Cubierto</th>
              <th scope="col">Estado</th>
            </tr>
          </thead>
          <tbody>
            {model.rows.map((row) => (
              <tr key={row[0]}>
                <td>{row[0]}</td>
                <td>{row[2]}</td>
                <td>{row[3]}</td>
                <td className={row[5] === 'Vencido' ? styles.neg : undefined}>{row[5]}</td>
              </tr>
            ))}
          </tbody>
        </table>
        <div className={styles.paperTotals}>
          <span>
            Recibido <b>{model.totals.recibido}</b>
          </span>
          <span>
            Objetivo <b>{model.totals.objetivo}</b>
          </span>
          <span>
            Avance <b>{model.totals.avance}</b>
          </span>
        </div>
      </article>
    )
  }

  const { model } = props
  return (
    <article className={styles.paper} aria-label="Vista previa del PDF">
      <Header
        lines={model.issuerLines}
        title={`${model.title}${model.clientLines[0] ? ` · ${model.clientLines[0]}` : ''}`}
        generated={model.generatedLabel}
      />
      <table className={styles.paperTable}>
        <thead>
          <tr>
            <th scope="col">Periodo</th>
            <th scope="col">Objetivo</th>
            <th scope="col">Cubierto</th>
            <th scope="col">Falta</th>
          </tr>
        </thead>
        <tbody>
          {model.periodRows.map((row, index) => (
            <tr key={`${row[0]}-${index}`}>
              <td>{row[0]}</td>
              <td>{row[3]}</td>
              <td>{row[4]}</td>
              <td className={row[5] !== '-' ? styles.neg : undefined}>{row[5]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <table className={styles.paperTable}>
        <thead>
          <tr>
            <th scope="col">Fecha</th>
            <th scope="col">Monto</th>
            <th scope="col">Soporte</th>
          </tr>
        </thead>
        <tbody>
          {model.paymentRows.length === 0 && (
            <tr>
              <td colSpan={3}>Sin pagos en este rango.</td>
            </tr>
          )}
          {model.paymentRows.map((row, index) => (
            <tr key={`${row[0]}-${index}`}>
              <td>{row[0]}</td>
              <td>{row[1]}</td>
              <td>{row[4]}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <div className={styles.paperTotals}>
        <span>
          Pagado <b>{model.totals.pagado}</b>
        </span>
        <span>
          Objetivo <b>{model.totals.objetivo}</b>
        </span>
        <span className={model.totals.vencido !== '$ 0' ? styles.neg : undefined}>
          Vencido <b>{model.totals.vencido}</b>
        </span>
      </div>
      {model.receipts.length > 0 && (
        <p className={styles.paperAnnex}>
          Anexo: {model.receipts.length} {model.receipts.length === 1 ? 'comprobante' : 'comprobantes'}
        </p>
      )}
    </article>
  )
}

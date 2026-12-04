import { Card } from '@/components/ui/Card'
import { EmptyState } from '@/components/ui/Feedback'
import { compactMoney, formatIsoDate } from '@/lib/format'
import type { AutomationRun } from '@/types/domain'
import styles from '../automation.module.css'

const SOURCE_LABEL: Record<AutomationRun['source'], string> = {
  cron: 'Automático',
  manual: 'Manual',
  app: 'Al abrir la app',
}

function describe(run: AutomationRun): string {
  if (run.createdCount === 0) return 'No faltaba ningún periodo.'
  const people = run.details
    .map((detail) => `${detail.name.split(' ')[0]} ${compactMoney(detail.amount)}`)
    .join(', ')
  const count = `${run.createdCount} ${run.createdCount === 1 ? 'periodo creado' : 'periodos creados'}`
  return people ? `${count}: ${people}.` : `${count}.`
}

export function HistoryCard({ runs }: { runs: AutomationRun[] }) {
  return (
    <Card title="Lo que he creado">
      {runs.length === 0 ? (
        <EmptyState>
          Aún no se ha creado nada. El día 1 aparece aquí lo que se cree solo.
        </EmptyState>
      ) : (
        runs.map((run) => (
          <div key={run.id} className={styles.run}>
            <div>
              <span className={styles.runDate}>{formatIsoDate(run.runOn)}</span>
              <span className={styles.runSource}>{SOURCE_LABEL[run.source]}</span>
            </div>
            <span className={styles.runText}>{describe(run)}</span>
          </div>
        ))
      )}
    </Card>
  )
}

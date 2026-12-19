import React from 'react';
import PropTypes from 'prop-types';
import { HEALTH_LABEL, Horse, type StaffGuide } from '../../api/trainerApi';
import { Badge, Callout, Loading, Panel } from '../ui/Ht';
import { Icon } from '../ui/Icon';


export const StaffGuidePanel: React.FC<{ title?: string; type?: string | null; track?: string; guide?: StaffGuide | null; testId?: string }> = ({ title = 'Hướng dẫn cho Mã phu', type, track, guide, testId }) => {
  if (!guide) return null;
  return (
    <Panel as="h3" title={title}>
      <div className="ht-panel__body" data-testid={testId} style={{ display: 'grid', gap: 10 }}>
        {(type || track) && (
          <dl className="ht-kv">
            {type && <><dt>Loại giáo án</dt><dd>{type}</dd></>}
            {track && <><dt>Đường tập</dt><dd data-testid={testId ? `${testId}-track` : undefined}>{track}</dd></>}
          </dl>
        )}
        {guide.summary && <p style={{ margin: 0 }}>{guide.summary}</p>}
        <ol style={{ margin: 0, paddingLeft: 20, display: 'grid', gap: 6 }}>
          {guide.steps.map((step) => <li key={step}>{step}</li>)}
        </ol>
      </div>
    </Panel>
  );
};

export const HorseBadges: React.FC<{ horse: Horse; compact?: boolean }> = ({ horse, compact }) => {
  const [label, tone] = HEALTH_LABEL[horse.health];
  return (
    <span className="ht-horse-card__badges">
      <Badge tone={tone}>{label}</Badge>
      {horse.trainingLocked && <Badge tone="danger" plain style={{ letterSpacing: '.06em' }}><Icon name="lock" size={12} />&nbsp;KHÓA TẬP</Badge>}
      {!compact && horse.pendingCase && <Badge tone="info" plain>Chờ khám #{horse.pendingCase}</Badge>}
      {!compact && horse.form === 'GOOD' && <Badge tone="brand" plain>Form tốt</Badge>}
    </span>
  );
};
Object.assign(HorseBadges, {
  propTypes: {
    horse: PropTypes.shape({ health: PropTypes.string.isRequired, trainingLocked: PropTypes.bool.isRequired }).isRequired,
    compact: PropTypes.bool,
  },
});

export const LoadState: React.FC<{ loading: boolean; error: string | null; onRetry: () => void }> = ({ loading, error, onRetry }) => (
  <div className="ht ht-page">
    {error ? (
      <Callout tone="danger" title="Không tải được dữ liệu" style={{ maxWidth: 640 }}>
        {error}
        <br />
        <button type="button" className="ht-btn ht-btn--secondary ht-btn--sm" data-testid="load-retry-btn" style={{ marginTop: 10 }} onClick={onRetry}>Thử lại</button>
      </Callout>
    ) : loading ? <Loading /> : null}
  </div>
);
LoadState.propTypes = { loading: PropTypes.bool.isRequired, error: PropTypes.string, onRetry: PropTypes.func.isRequired };


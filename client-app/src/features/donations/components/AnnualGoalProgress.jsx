import React from 'react';
import './AnnualGoalProgress.css';

const AnnualGoalProgress = ({ goalData }) => {
  return (
    <section className="asisco-goal-card" aria-label={goalData.title}>
      <div className="asisco-goal-card__header">
        <div>
          <h2 className="asisco-goal-card__title">{goalData.title}</h2>
          <p className="asisco-goal-card__subtitle">
            {goalData.currentFormatted} de {goalData.targetFormatted}
          </p>
        </div>
        <div className="asisco-goal-card__percentage">{goalData.percentage}%</div>
      </div>

      <div
        className="asisco-goal-card__track"
        role="progressbar"
        aria-valuenow={goalData.percentage}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <div
          className="asisco-goal-card__fill"
          style={{ width: `${goalData.percentage}%` }}
        />
      </div>

      <div className="asisco-goal-card__footer">
        <span>{goalData.startLabel}</span>
        <span>{goalData.endLabel}</span>
      </div>
    </section>
  );
};

export default AnnualGoalProgress;

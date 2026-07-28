"use client";

import { useState, useMemo } from "react";
import RoiChart, { ChartData } from "./RoiChart";
import styles from "./RoiCalculator.module.css";

interface Inputs {
  monthlySpend: number;
  hoursSaved: number;
  hourlyCost: number;
}

function fmt(n: number): string {
  const abs = Math.abs(n);
  const s = n < 0 ? "-" : "";
  if (abs >= 1e6) return s + "$" + (abs / 1e6).toFixed(2) + "M";
  if (abs >= 1e3) return s + "$" + (abs / 1e3).toFixed(0) + "k";
  return s + "$" + Math.round(abs);
}

export default function RoiCalculator() {
  const [inputs, setInputs] = useState<Inputs>({
    monthlySpend: 5000,
    hoursSaved: 20,
    hourlyCost: 75,
  });

  const results = useMemo(() => {
    const { monthlySpend, hoursSaved, hourlyCost } = inputs;
    const annualInvest = monthlySpend * 12;
    const grossValue = hoursSaved * 52 * hourlyCost;
    const netSavings = grossValue - annualInvest;
    const roi = annualInvest > 0 ? (netSavings / annualInvest) * 100 : null;
    const monthlyGross = grossValue / 12;

    let paybackText = "—";
    if (monthlyGross > 0) {
      const pb = monthlySpend / monthlyGross;
      if (pb <= 0.05) paybackText = "Immediate";
      else if (pb < 1) paybackText = `${Math.round(pb * 30)} days`;
      else paybackText = `${pb.toFixed(1)} mo`;
    }

    return { annualInvest, grossValue, netSavings, roi, paybackText };
  }, [inputs]);

  const chartData: ChartData = {
    y1cost: results.annualInvest,
    y1value: results.grossValue,
    y2cost: results.annualInvest * 2,
    y2value: results.grossValue * 2,
  };

  function handleChange(field: keyof Inputs) {
    return (e: React.ChangeEvent<HTMLInputElement>) => {
      setInputs((prev) => ({ ...prev, [field]: parseFloat(e.target.value) || 0 }));
    };
  }

  const isPositive = results.netSavings >= 0;

  return (
    <main className={styles.main}>
      <div className={styles.wrap}>

        <header className={styles.header}>
          <p className={styles.eyebrow}>Return on Investment</p>
          <h1 className={styles.h1}>ROI Calculator</h1>
          <p className={styles.subtitle}>
            Estimate annual returns from time recaptured and operational efficiency.
            Adjust the inputs to model your scenario.
          </p>
        </header>

        <div className={styles.grid}>

          {/* Inputs */}
          <div className={styles.card}>
            <p className={styles.cardLabel}>Your Numbers</p>

            <div className={styles.field}>
              <label htmlFor="monthly-spend">Monthly Investment</label>
              <div className={styles.inputRow}>
                <span className={`${styles.affix} ${styles.pre}`}>$</span>
                <input
                  id="monthly-spend"
                  type="number"
                  min={0}
                  step={100}
                  value={inputs.monthlySpend}
                  onChange={handleChange("monthlySpend")}
                />
                <span className={`${styles.affix} ${styles.suf}`}>/ mo</span>
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="hours-saved">Hours Saved per Week</label>
              <div className={styles.inputRow}>
                <input
                  id="hours-saved"
                  type="number"
                  min={0}
                  step={1}
                  value={inputs.hoursSaved}
                  onChange={handleChange("hoursSaved")}
                  style={{ paddingLeft: "14px" }}
                />
                <span className={`${styles.affix} ${styles.suf}`}>hrs / wk</span>
              </div>
            </div>

            <div className={styles.field}>
              <label htmlFor="hourly-cost">Fully-Loaded Hourly Rate</label>
              <div className={styles.inputRow}>
                <span className={`${styles.affix} ${styles.pre}`}>$</span>
                <input
                  id="hourly-cost"
                  type="number"
                  min={0}
                  step={5}
                  value={inputs.hourlyCost}
                  onChange={handleChange("hourlyCost")}
                />
                <span className={`${styles.affix} ${styles.suf}`}>/ hr</span>
              </div>
            </div>
          </div>

          {/* Outputs */}
          <div className={styles.card}>
            <p className={styles.cardLabel}>Projected Returns</p>
            <div className={styles.metrics}>

              <div
                className={styles.metric}
                style={{
                  background: isPositive
                    ? "var(--accent-bg)"
                    : "rgba(192,57,43,0.10)",
                }}
              >
                <p className={styles.metricLabel} style={{ color: isPositive ? "var(--accent)" : "#C0392B", opacity: 0.85 }}>
                  Annual Net Savings
                </p>
                <p
                  className={styles.metricValue}
                  style={{ color: isPositive ? "var(--accent)" : "#C0392B" }}
                >
                  {fmt(results.netSavings)}
                </p>
                <p className={styles.metricNote}>After investment</p>
              </div>

              <div className={styles.metric}>
                <p className={styles.metricLabel}>Payback Period</p>
                <p className={styles.metricValue}>{results.paybackText}</p>
                <p className={styles.metricNote}>Months to break even</p>
              </div>

              <div className={styles.metric}>
                <p className={styles.metricLabel}>Gross Value / Year</p>
                <p className={styles.metricValue}>{fmt(results.grossValue)}</p>
                <p className={styles.metricNote}>Hours recovered</p>
              </div>

              <div className={styles.metric}>
                <p className={styles.metricLabel}>First-Year ROI</p>
                <p className={styles.metricValue}>
                  {results.roi !== null ? `${Math.round(results.roi)}%` : "—"}
                </p>
                <p className={styles.metricNote}>Return on spend</p>
              </div>

            </div>
          </div>

          {/* Chart */}
          <div className={`${styles.card} ${styles.full}`}>
            <p className={styles.cardLabel}>Cumulative Value vs. Investment — Year 1 &amp; Year 2</p>
            <RoiChart data={chartData} />
            <div className={styles.legend}>
              <div className={styles.legendItem}>
                <div className={styles.legendSwatch} style={{ background: "var(--chart-cost)" }} />
                <span>Cumulative Investment</span>
              </div>
              <div className={styles.legendItem}>
                <div className={styles.legendSwatch} style={{ background: "var(--chart-value)" }} />
                <span>Cumulative Value Generated</span>
              </div>
            </div>
          </div>

        </div>
      </div>
    </main>
  );
}

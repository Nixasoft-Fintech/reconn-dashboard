const toNumber = (value) => Number(value ?? 0);

const sum = (...values) =>
  values.reduce((total, value) => total + toNumber(value), 0);

export function getReconciliationCounts(summary) {
  const overall = summary?.overall ?? summary ?? {};

  return {
    sourceCount: toNumber(
      overall.total_source_records ?? overall.source_record_count,
    ),
    matchedCount: toNumber(
      overall.total_matched_records ?? overall.matched_count,
    ),
  };
}

export function getDashboardMetrics(summary) {
  const overall = summary?.overall ?? summary ?? {};
  const fundRequest =
    summary?.fund_request ?? summary?.by_source?.fund_request ?? {};
  const vaTransaction =
    summary?.va_transaction ?? summary?.by_source?.va_transaction ?? {};
  const fundRequestTotalValue =
    fundRequest.total_amount ??
    (fundRequest.total_records !== undefined
      ? sum(
          fundRequest.matched_amount,
          fundRequest.unmatched_amount,
          fundRequest.excluded_amount,
        )
      : (fundRequest.eligible_source_amount ?? fundRequest.matched_amount));
  const vaTransactionTotalValue =
    vaTransaction.total_amount ??
    (vaTransaction.total_records !== undefined
      ? sum(vaTransaction.matched_amount, vaTransaction.unmatched_amount)
      : (vaTransaction.eligible_source_amount ?? vaTransaction.matched_amount));
  const matchedCount = toNumber(
    overall.total_matched_records ?? overall.matched_count,
  );
  const matchedAmount = toNumber(
    overall.total_matched_amount ?? overall.matched_amount,
  );
  const unmatchedBankCount = toNumber(
    overall.total_unmatched_bank_records ?? overall.unmatched_bank_count,
  );
  const unmatchedBankAmount = toNumber(
    overall.total_unmatched_bank_amount ?? overall.unmatched_bank_amount,
  );
  const totalBankCount = toNumber(
    overall.total_bank_records ?? overall.bank_record_count,
  );

  return {
    summaryData: [
      {
        title: "Fund Request",
        count: toNumber(fundRequest.total_records ?? fundRequest.record_count),
        value: toNumber(fundRequestTotalValue),
        icon: "send",
        color: "blue",
      },
      {
        title: "VA Transfer",
        count: toNumber(
          vaTransaction.total_records ?? vaTransaction.record_count,
        ),
        value: toNumber(vaTransactionTotalValue),
        icon: "arrow-left-right",
        color: "purple",
      },
      {
        title: "Account Statement",
        count: totalBankCount,
        value: matchedAmount + unmatchedBankAmount,
        icon: "file-text",
        color: "orange",
      },
    ],
    reconciliationData: [
      {
        title: "Fund Request",
        matchedCount: toNumber(
          fundRequest.matched_records ?? fundRequest.matched_count,
        ),
        matchedValue: toNumber(fundRequest.matched_amount),
        unmatchedCount: toNumber(
          fundRequest.unmatched_records ?? fundRequest.status_counts?.NOT_FOUND,
        ),
        unmatchedValue: toNumber(fundRequest.unmatched_amount),
        excludedCount:
          fundRequest.excluded_records != null
            ? toNumber(fundRequest.excluded_records)
            : fundRequest.other_records != null
              ? toNumber(fundRequest.other_records)
              : null,
        excludedValue:
          fundRequest.excluded_amount != null
            ? toNumber(fundRequest.excluded_amount)
            : fundRequest.other_amount != null
              ? toNumber(fundRequest.other_amount)
              : null,
      },
      {
        title: "VA Transfer",
        matchedCount: toNumber(
          vaTransaction.matched_records ?? vaTransaction.matched_count,
        ),
        matchedValue: toNumber(vaTransaction.matched_amount),
        unmatchedCount: toNumber(
          vaTransaction.unmatched_records ??
            vaTransaction.status_counts?.NOT_FOUND,
        ),
        unmatchedValue: toNumber(vaTransaction.unmatched_amount),
        excludedCount:
          vaTransaction.excluded_records != null
            ? toNumber(vaTransaction.excluded_records)
            : vaTransaction.other_records != null
              ? toNumber(vaTransaction.other_records)
              : 0,
        excludedValue:
          vaTransaction.excluded_amount != null
            ? toNumber(vaTransaction.excluded_amount)
            : vaTransaction.other_amount != null
              ? toNumber(vaTransaction.other_amount)
              : 0,
      },
      {
        title: "Account Statement",
        matchedCount,
        matchedValue: matchedAmount,
        unmatchedCount: unmatchedBankCount,
        unmatchedValue: unmatchedBankAmount,
      },
    ],
  };
}

const getSourceMetrics = (source, title, icon, color) => {
  const totalValue =
    source.total_amount ??
    (source.total_records !== undefined
      ? sum(
          source.matched_amount,
          source.unmatched_amount,
          source.excluded_amount,
        )
      : (source.eligible_source_amount ?? source.matched_amount));

  return {
    summary: {
      title,
      count: toNumber(source.total_records ?? source.record_count),
      value: toNumber(totalValue),
      icon,
      color,
    },
    reconciliation: {
      title,
      matchedCount: toNumber(source.matched_records ?? source.matched_count),
      matchedValue: toNumber(source.matched_amount),
      unmatchedCount: toNumber(
        source.unmatched_records ?? source.status_counts?.NOT_FOUND,
      ),
      unmatchedValue: toNumber(source.unmatched_amount),
      excludedCount:
        source.excluded_records != null
          ? toNumber(source.excluded_records)
          : source.other_records != null
            ? toNumber(source.other_records)
            : null,
      excludedValue:
        source.excluded_amount != null
          ? toNumber(source.excluded_amount)
          : source.other_amount != null
            ? toNumber(source.other_amount)
            : null,
    },
  };
};

export function getMode2DashboardMetrics(summary) {
  const overall = summary?.overall ?? summary ?? {};

  const sources = [
    {
      key: "fund_request",
      title: "Fund Request",
      icon: "send",
      color: "blue",
    },
    {
      key: "va_transaction",
      title: "VA Transfer",
      icon: "arrow-left-right",
      color: "purple",
    },
    {
      key: "payout",
      title: "Payout",
      icon: "send",
      color: "blue",
    },
    {
      key: "nxpayout",
      title: "NXPayout",
      icon: "send",
      color: "purple",
    },
    {
      key: "upi_payout",
      title: "UPI Payout",
      icon: "send",
      color: "orange",
    },
  ];

  const sourceMetrics = sources.map(({ key, ...config }) => {
    const source = summary?.[key] ?? summary?.by_source?.[key] ?? {};

    return getSourceMetrics(source, ...Object.values(config));
  });

  const matchedAmount = toNumber(
    overall.total_matched_amount ?? overall.matched_amount,
  );

  const unmatchedBankAmount = toNumber(
    overall.total_unmatched_bank_amount ?? overall.unmatched_bank_amount,
  );

  const totalBankCount = toNumber(
    overall.total_bank_records ?? overall.bank_record_count,
  );

  const unmatchedBankCount = toNumber(
    overall.total_unmatched_bank_records ?? overall.unmatched_bank_count,
  );

  return {
    summaryData: [
      ...sourceMetrics.map((item) => item.summary),
      {
        title: "Account Statement",
        count: totalBankCount,
        value: matchedAmount + unmatchedBankAmount,
        icon: "file-text",
        color: "orange",
      },
    ],

    reconciliationData: [
      ...sourceMetrics.map((item) => item.reconciliation),
      {
        title: "Account Statement",
        matchedCount: toNumber(
          overall.total_matched_records ?? overall.matched_count,
        ),
        matchedValue: matchedAmount,
        unmatchedCount: unmatchedBankCount,
        unmatchedValue: unmatchedBankAmount,
      },
    ],
  };
}

/**
 * Terms and Notes Dynamic Formatter
 * Dynamically keeps monetary numbers in invoice notes and terms in sync
 * with live line item totals, deposits, and payment plan installments.
 */

export interface DynamicTermsOptions {
  total: number;
  deposit?: number;
  plan?: {
    enabled?: boolean;
    numberOfInstallments?: number;
    installmentsCount?: number;
    frequency?: string;
    installmentAmount?: number;
    depositAmount?: number;
    downPayment?: number;
  } | null;
}

/**
 * Dynamically replaces hardcoded dollar amounts or placeholders
 * inside notes and terms strings with live numbers.
 */
export function formatDynamicTerms(
  notesText: string,
  options: DynamicTermsOptions
): string {
  if (!notesText) return '';

  const total = Number(options.total) || 0;
  const deposit = Math.max(0, Math.min(total, Number(options.deposit || options.plan?.depositAmount || options.plan?.downPayment || 0)));
  const balance = Math.max(0, total - deposit);

  let updated = notesText;

  // 1. Dynamically replace Mobilization Deposit ($...) or Deposit ($...)
  updated = updated.replace(
    /(?:Mobilization\s+)?Deposit\s*(?:\([^\)]*?\$[\d,.]+[^\)]*?\)|:\s*\$[\d,.]+|\s*\$[\d,.]+)/gi,
    (match) => {
      const isParen = match.includes('(');
      return isParen
        ? `Mobilization Deposit ($${deposit.toFixed(2)})`
        : `Mobilization Deposit: $${deposit.toFixed(2)}`;
    }
  );

  // 2. Dynamically replace Final / Remaining balance: "Final ... ($...)" or "Final 50% ($...)" or "Remaining balance ($...)"
  updated = updated.replace(
    /(?:Final|Remaining)\s+(?:balance\s+)?(?:\d+%\s+)?(?:\([^\)]*?\$[\d,.]+[^\)]*?\)|:\s*\$[\d,.]+|\s*\$[\d,.]+)/gi,
    (match) => {
      const isParen = match.includes('(');
      return isParen
        ? `Final remaining balance ($${balance.toFixed(2)})`
        : `Final remaining balance: $${balance.toFixed(2)}`;
    }
  );

  // 3. Dynamically replace Total Due / Invoiced Total: "Total Amount Due: $..."
  updated = updated.replace(
    /Total\s+(?:Amount|Due|Fee)?\s*(?:\:|\-)?\s*\$[\d,.]+/gi,
    `Total Amount Due: $${total.toFixed(2)}`
  );

  // 4. Dynamically replace payment plan installment phrases: "[N] [frequency] installments of $[amount]"
  if (options.plan?.enabled) {
    const instCount = options.plan.numberOfInstallments || options.plan.installmentsCount || 3;
    const instAmt = options.plan.installmentAmount || (balance / instCount);
    const freq = options.plan.frequency || 'monthly';

    updated = updated.replace(
      /\d+\s+(?:monthly|biweekly|weekly|installments)\s+installments\s+of\s+\$[\d,.]+/gi,
      `${instCount} ${freq} installments of $${Number(instAmt).toFixed(2)}`
    );
  }

  // 5. Replace standard variable placeholders:
  updated = updated
    .replace(/\{total\}/gi, `$${total.toFixed(2)}`)
    .replace(/\{deposit\}/gi, `$${deposit.toFixed(2)}`)
    .replace(/\{balance\}/gi, `$${balance.toFixed(2)}`)
    .replace(/\{installments\}/gi, String(options.plan?.numberOfInstallments || options.plan?.installmentsCount || 3))
    .replace(/\{installmentAmount\}/gi, `$${Number(options.plan?.installmentAmount || 0).toFixed(2)}`)
    .replace(/\{frequency\}/gi, String(options.plan?.frequency || 'monthly'));

  return updated;
}

/**
 * Builds a dynamic terms template based on selected billing configuration.
 */
export function buildStandardTerms(
  total: number,
  deposit: number,
  plan?: any
): string {
  const balance = Math.max(0, total - deposit);

  if (plan?.enabled) {
    const instCount = plan.numberOfInstallments || plan.installmentsCount || 3;
    const instAmt = plan.installmentAmount || (balance / instCount);
    const freq = plan.frequency || 'monthly';
    const dp = Math.max(0, Number(plan.depositAmount || plan.downPayment || deposit || 0));

    if (dp > 0) {
      return `Payment Plan Terms: Initial Down Payment ($${dp.toFixed(2)}) due upon execution, followed by ${instCount} ${freq} installments of $${Number(instAmt).toFixed(2)} each until total balance ($${total.toFixed(2)}) is settled.`;
    } else {
      return `Payment Plan Terms: ${instCount} ${freq} installments of $${Number(instAmt).toFixed(2)} each until total ($${total.toFixed(2)}) is settled.`;
    }
  }

  if (deposit > 0 && deposit < total) {
    const depositPct = Math.round((deposit / total) * 100);
    return `Payment Terms: ${depositPct}% Mobilization Deposit ($${deposit.toFixed(2)}) due upon execution to commence provisioning. Final remaining balance ($${balance.toFixed(2)}) due upon deployment and client sign-off.`;
  }

  return `Payment Terms: Full payment of $${total.toFixed(2)} due upon receipt of invoice.`;
}

/**
 * Cleans notes for client-facing estimate/inquiry display so preliminary
 * price estimates do not leak to the customer before official invoice approval.
 */
export function cleanCustomerScopeNotes(notesText: string): string {
  if (!notesText) return '';
  return notesText
    .replace(/\$\d+(\.\d{2})?/g, '[Determined Upon Official Invoice]')
    .replace(/50%\s+Mobilization\s+Deposit\s*\([^\)]*\)/gi, 'Mobilization Deposit (Applicable Upon Official Invoice)')
    .replace(/Final\s+50%\s*\([^\)]*\)/gi, 'Final Balance (Applicable Upon Deployment)');
}

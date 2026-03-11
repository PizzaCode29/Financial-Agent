import React, { useMemo, useState } from "react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Upload, FileSpreadsheet, Sparkles, BarChart3, CheckCircle2, AlertCircle } from "lucide-react";

const defaultCOA = `account_code,account_name,category
4000,Revenue,Income
4010,Services Revenue,Income
5000,Cost of Sales,Expense
6100,Salaries,Expense
6200,Software,Expense
6300,Marketing,Expense
1000,Cash,Asset`;

const sampleCsv1 = `account_code,period,amount
4000,2026-01,125000
5000,2026-01,42000
6100,2026-01,28000
6200,2026-01,5000
6300,2026-01,7000`;

const sampleCsv2 = `account_code,period,amount
4000,2026-02,138000
5000,2026-02,47000
6100,2026-02,28500
6200,2026-02,6500
6300,2026-02,9000`;

const sampleCsv3 = `account_code,period,amount
4000,2026-03,121000
5000,2026-03,43500
6100,2026-03,29000
6200,2026-03,6400
6300,2026-03,8400`;

function parseCsv(text) {
  const lines = text.trim().split(/\r?\n/).filter(Boolean);
  if (!lines.length) return [];
  const headers = lines[0].split(",").map((h) => h.trim());
  return lines.slice(1).map((line) => {
    const values = line.split(",").map((v) => v.trim());
    const row = {};
    headers.forEach((h, i) => {
      row[h] = values[i] ?? "";
    });
    return row;
  });
}

function formatMoney(n) {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: 0,
  }).format(Number(n || 0));
}

function getCommentary(metrics) {
  const { revenue, expenses, grossProfit, netMargin, topExpense, periods } = metrics;
  const trend = periods.length >= 2
    ? Number(periods[periods.length - 1].revenue) > Number(periods[0].revenue)
      ? "Revenue shows an overall upward movement across the uploaded periods."
      : "Revenue is softening across the uploaded periods and should be reviewed against pipeline or seasonality."
    : "Only one period is available, so trend commentary is limited.";

  const marginText = netMargin >= 25
    ? "Margins appear healthy for this sample set."
    : netMargin >= 10
      ? "Margins are positive, though there may be room to improve cost control."
      : "Margin performance is tight, suggesting a need to review expense drivers and pricing assumptions.";

  return `Based on the uploaded files and the provided chart of accounts, total revenue is ${formatMoney(revenue)} and total expenses are ${formatMoney(expenses)}, resulting in gross profit of ${formatMoney(grossProfit)}. ${trend} ${marginText} The largest expense category in the current sample is ${topExpense?.name || "N/A"} at ${formatMoney(topExpense?.amount || 0)}. This prototype demonstrates how the agent can consolidate multiple CSV inputs, align them to the chart of accounts, and produce simple finance commentary for non-technical users.`;
}

export default function FinanceAIAgentDemo() {
  const [coaText, setCoaText] = useState(defaultCOA);
  const [csvTexts, setCsvTexts] = useState([sampleCsv1, sampleCsv2, sampleCsv3]);
  const [commentary, setCommentary] = useState("");

  const coaMap = useMemo(() => {
    const rows = parseCsv(coaText);
    const map = {};
    rows.forEach((r) => {
      map[r.account_code] = {
        account_name: r.account_name,
        category: r.category,
      };
    });
    return map;
  }, [coaText]);

  const analysis = useMemo(() => {
    const allRows = csvTexts.flatMap((t) => parseCsv(t));
    const enriched = allRows.map((row) => ({
      ...row,
      amount: Number(row.amount || 0),
      account_name: coaMap[row.account_code]?.account_name || "Unmapped Account",
      category: coaMap[row.account_code]?.category || "Unmapped",
    }));

    const byPeriod = {};
    const byCategory = {};
    const byAccount = {};
    let revenue = 0;
    let expenses = 0;

    enriched.forEach((row) => {
      byPeriod[row.period] = byPeriod[row.period] || { revenue: 0, expenses: 0 };
      byCategory[row.category] = (byCategory[row.category] || 0) + row.amount;
      byAccount[row.account_name] = (byAccount[row.account_name] || 0) + row.amount;

      if (row.category === "Income") {
        revenue += row.amount;
        byPeriod[row.period].revenue += row.amount;
      }
      if (row.category === "Expense") {
        expenses += row.amount;
        byPeriod[row.period].expenses += row.amount;
      }
    });

    const periods = Object.entries(byPeriod)
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([period, vals]) => ({ period, ...vals }));

    const accountExpenses = Object.entries(byAccount)
      .map(([name, amount]) => ({ name, amount }))
      .sort((a, b) => b.amount - a.amount);

    const grossProfit = revenue - expenses;
    const netMargin = revenue ? (grossProfit / revenue) * 100 : 0;
    const unmappedCount = enriched.filter((r) => r.category === "Unmapped").length;

    return {
      enriched,
      revenue,
      expenses,
      grossProfit,
      netMargin,
      periods,
      topExpense: accountExpenses.find((a) => a.name !== "Revenue" && a.name !== "Services Revenue"),
      unmappedCount,
    };
  }, [csvTexts, coaMap]);

  const maxValue = Math.max(...analysis.periods.map((p) => Math.max(p.revenue, p.expenses)), 1);

  const loadExample = () => {
    setCoaText(defaultCOA);
    setCsvTexts([sampleCsv1, sampleCsv2, sampleCsv3]);
    setCommentary("");
  };

  const updateCsv = (index, value) => {
    const next = [...csvTexts];
    next[index] = value;
    setCsvTexts(next);
  };

  return (
    <div className="min-h-screen bg-slate-50 p-6">
      <div className="mx-auto max-w-7xl space-y-6">
        <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
          <div>
            <h1 className="text-3xl font-semibold tracking-tight">Finance AI Agent Demo</h1>
            <p className="mt-1 text-sm text-slate-600">
              A lightweight prototype that consolidates CSV inputs, maps them to a chart of accounts, and generates commentary.
            </p>
          </div>
          <Button onClick={loadExample} className="rounded-2xl">
            Load sample data
          </Button>
        </div>

        <div className="grid gap-6 lg:grid-cols-2">
          <Card className="rounded-2xl shadow-sm">
            <CardHeader>
              <CardTitle className="flex items-center gap-2"><Upload className="h-5 w-5" /> Import Setup</CardTitle>
              <CardDescription>Paste sample CSV content to simulate a client-ready proof of concept.</CardDescription>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <label className="mb-2 block text-sm font-medium">Chart of Accounts</label>
                <Textarea value={coaText} onChange={(e) => setCoaText(e.target.value)} className="min-h-[150px] rounded-2xl" />
              </div>
              {csvTexts.map((text, i) => (
                <div key={i}>
                  <label className="mb-2 block text-sm font-medium">CSV Dataset {i + 1}</label>
                  <Textarea value={text} onChange={(e) => updateCsv(i, e.target.value)} className="min-h-[120px] rounded-2xl" />
                </div>
              ))}
              <div className="flex items-center gap-2 text-sm text-slate-500">
                <FileSpreadsheet className="h-4 w-4" />
                Designed to evolve into file upload, validation, and export workflows.
              </div>
            </CardContent>
          </Card>

          <div className="space-y-6">
            <div className="grid gap-4 sm:grid-cols-2">
              <Card className="rounded-2xl shadow-sm">
                <CardContent className="p-5">
                  <div className="text-sm text-slate-500">Total Revenue</div>
                  <div className="mt-2 text-2xl font-semibold">{formatMoney(analysis.revenue)}</div>
                </CardContent>
              </Card>
              <Card className="rounded-2xl shadow-sm">
                <CardContent className="p-5">
                  <div className="text-sm text-slate-500">Total Expenses</div>
                  <div className="mt-2 text-2xl font-semibold">{formatMoney(analysis.expenses)}</div>
                </CardContent>
              </Card>
              <Card className="rounded-2xl shadow-sm">
                <CardContent className="p-5">
                  <div className="text-sm text-slate-500">Gross Profit</div>
                  <div className="mt-2 text-2xl font-semibold">{formatMoney(analysis.grossProfit)}</div>
                </CardContent>
              </Card>
              <Card className="rounded-2xl shadow-sm">
                <CardContent className="p-5">
                  <div className="text-sm text-slate-500">Net Margin</div>
                  <div className="mt-2 text-2xl font-semibold">{analysis.netMargin.toFixed(1)}%</div>
                </CardContent>
              </Card>
            </div>

            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><BarChart3 className="h-5 w-5" /> Period View</CardTitle>
                <CardDescription>Simple visual comparison of revenue and expenses by period.</CardDescription>
              </CardHeader>
              <CardContent>
                <div className="space-y-4">
                  {analysis.periods.map((p) => (
                    <div key={p.period} className="space-y-2">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium">{p.period}</span>
                        <span className="text-slate-500">Revenue {formatMoney(p.revenue)} | Expenses {formatMoney(p.expenses)}</span>
                      </div>
                      <div className="space-y-2">
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-slate-900" style={{ width: `${(p.revenue / maxValue) * 100}%` }} />
                        </div>
                        <div className="h-3 w-full overflow-hidden rounded-full bg-slate-100">
                          <div className="h-full rounded-full bg-slate-400" style={{ width: `${(p.expenses / maxValue) * 100}%` }} />
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </CardContent>
            </Card>

            <Card className="rounded-2xl shadow-sm">
              <CardHeader>
                <CardTitle className="flex items-center gap-2"><Sparkles className="h-5 w-5" /> AI Commentary</CardTitle>
                <CardDescription>One-click generated narrative based on consolidated financial inputs.</CardDescription>
              </CardHeader>
              <CardContent className="space-y-4">
                <Button onClick={() => setCommentary(getCommentary(analysis))} className="rounded-2xl">
                  Generate commentary
                </Button>
                <div className="rounded-2xl border bg-white p-4 text-sm leading-6 text-slate-700 min-h-[140px]">
                  {commentary || "Click Generate commentary to create a client-facing narrative summary."}
                </div>
                <div className="flex items-start gap-2 text-sm">
                  {analysis.unmappedCount === 0 ? (
                    <>
                      <CheckCircle2 className="mt-0.5 h-4 w-4 text-emerald-600" />
                      <span>All rows are currently mapped to the chart of accounts.</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="mt-0.5 h-4 w-4 text-amber-600" />
                      <span>{analysis.unmappedCount} row(s) are unmapped and would need review in a production version.</span>
                    </>
                  )}
                </div>
              </CardContent>
            </Card>
          </div>
        </div>
      </div>
    </div>
  );
}

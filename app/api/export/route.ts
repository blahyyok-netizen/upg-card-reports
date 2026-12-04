import { NextRequest, NextResponse } from 'next/server';
import ExcelJS from 'exceljs';
import { requireApiSession } from '@/lib/api-auth';
import { buildCsv, parseExportPayload } from '@/lib/export-report';
import { safeCellText } from '@/lib/export-utils';

export async function POST(req: NextRequest) {
  const unauthorized = requireApiSession(req);
  if (unauthorized) return unauthorized;
  const parsed = parseExportPayload(await req.json().catch(() => null));
  if (!parsed.ok) return NextResponse.json({ error: parsed.error }, { status: 400 });
  const { payload } = parsed;
  const headers = {
    'Cache-Control': 'no-store',
    'Content-Disposition': `attachment; filename="${payload.fileName}-export.${payload.format}"`,
  };

  if (payload.format === 'json') {
    return new NextResponse(JSON.stringify({ title: payload.title, data: payload.rows }, null, 2), {
      headers: { ...headers, 'Content-Type': 'application/json' },
    });
  }
  if (payload.format === 'csv') {
    return new NextResponse(buildCsv(payload), {
      headers: { ...headers, 'Content-Type': 'text/csv; charset=utf-8' },
    });
  }

  const workbook = new ExcelJS.Workbook();
  const sheet = workbook.addWorksheet(payload.title || 'Report');
  sheet.columns = payload.columns.map((column) => ({ header: column.label, key: column.key, width: 18 }));
  for (const row of payload.rows) {
    sheet.addRow(Object.fromEntries(payload.columns.map((column) => [column.key, safeCellText(row[column.key], column.kind ?? 'text')])));
  }
  const buffer = await workbook.xlsx.writeBuffer();
  return new NextResponse(buffer, {
    headers: {
      ...headers,
      'Content-Type': 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    },
  });
}

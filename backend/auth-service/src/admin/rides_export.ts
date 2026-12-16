import PDFDocument from 'pdfkit';

/**
 * Server-side PDF export for ride/logistics booking records. One section per
 * booking: identity, parties, route, fare, full lifecycle timeline, offers and
 * disputes — the audit record ops keeps for incidents.
 */

interface ExportRide {
  rideId: string;
  state: string;
  bucket: string;
  passenger: { uid: string; name: string } | null;
  driver: { uid: string; name: string } | null;
  serviceType: string;
  category: string | null;
  city: string | null;
  pickup: string | null;
  destination: string | null;
  distanceKm: number | null;
  estimatedDurationMin: number | null;
  fareAmount: number | null;
  fareCurrency: string | null;
  paymentMethod: string | null;
  cancelledBy: string | null;
  cancellationReason: string | null;
  cancellationFeeMinor: number | null;
  disputeStatus: string | null;
  adminIntervention: boolean;
  createdAt: string | null;
  assignedAt: string | null;
  arrivedAt: string | null;
  startedAt: string | null;
  completedAt: string | null;
  closedAt: string | null;
  cancelledAt: string | null;
  updatedAt: string | null;
  offers: Array<{ driverId: string | null; status: string | null; amountMinor: number | null }>;
  disputes: Array<{ disputeId: string; status: string | null; category: string | null }>;
}

const ORANGE = '#E8580C';
const INK = '#2B1B0E';
const MUTED = '#8A7360';
const LINE = '#E7D5C2';

function fmtTs(iso: string | null): string {
  if (!iso) return '—';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '—';
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
}

function typeLabel(r: ExportRide): string {
  const kind =
    r.serviceType === 'move'
      ? 'Cargo / Ora Move'
      : r.serviceType === 'ride'
        ? 'Ride'
        : 'Parcel / Courier';
  return r.category ? `${kind} · ${r.category}` : kind;
}

function statusLabel(r: ExportRide): string {
  if (r.bucket === 'completed') return 'COMPLETED';
  if (r.bucket === 'cancelled')
    return r.state === 'CANCELLED'
      ? 'CANCELLED'
      : `CANCELLED (${r.state.replace(/_/g, ' ')})`;
  return r.state.replace(/_/g, ' ');
}

function fieldRow(
  doc: PDFKit.PDFDocument,
  label: string,
  value: string,
  y: number,
): number {
  doc
    .font('Helvetica')
    .fontSize(8.5)
    .fillColor(MUTED)
    .text(label.toUpperCase(), 48, y, { width: 130 });
  doc
    .font('Helvetica')
    .fontSize(10)
    .fillColor(INK)
    .text(value, 182, y, { width: 380 });
  return Math.max(y + 16, doc.y + 2);
}

export async function buildRidesPdf(
  rides: ExportRide[],
  generatedBy: string,
): Promise<Buffer> {
  const doc = new PDFDocument({ size: 'A4', margin: 48 });
  const chunks: Buffer[] = [];
  doc.on('data', (c: Buffer) => chunks.push(c));
  const done = new Promise<Buffer>((resolve) => {
    doc.on('end', () => resolve(Buffer.concat(chunks)));
  });

  // ── Report header ──────────────────────────────────────────────────
  doc
    .rect(0, 0, 612, 86)
    .fill(ORANGE);
  doc
    .font('Helvetica-Bold')
    .fontSize(20)
    .fillColor('#FFFFFF')
    .text('ORA', 48, 24);
  doc
    .font('Helvetica')
    .fontSize(11)
    .text('Ride & Logistics Booking Record', 48, 50);
  doc
    .fontSize(8.5)
    .text(
      `Generated ${fmtTs(new Date().toISOString())} · ${rides.length} booking(s) · by ${generatedBy}`,
      48,
      66,
      { width: 516 },
    );

  rides.forEach((r, idx) => {
    if (idx > 0) doc.addPage();
    let y = 108;

    // Booking title + status
    doc.font('Helvetica-Bold').fontSize(13).fillColor(INK).text(`Booking ${r.rideId}`, 48, y);
    doc
      .font('Helvetica-Bold')
      .fontSize(9)
      .fillColor(
        r.bucket === 'completed' ? '#1E7B3C' : r.bucket === 'cancelled' ? '#B3261E' : ORANGE,
      )
      .text(statusLabel(r), 48, y, { width: 516, align: 'right' });
    y += 20;
    doc.moveTo(48, y).lineTo(564, y).strokeColor(LINE).stroke();
    y += 10;

    // Parties + route
    y = fieldRow(doc, 'Type', typeLabel(r), y);
    y = fieldRow(
      doc,
      'Passenger',
      r.passenger ? `${r.passenger.name}  (${r.passenger.uid})` : '—',
      y,
    );
    y = fieldRow(
      doc,
      r.serviceType === 'ride' ? 'Driver' : 'Courier',
      r.driver ? `${r.driver.name}  (${r.driver.uid})` : 'Unassigned',
      y,
    );
    y = fieldRow(doc, 'City', r.city ?? '—', y);
    y = fieldRow(doc, 'Pickup', r.pickup ?? '—', y);
    y = fieldRow(doc, 'Destination', r.destination ?? '—', y);
    if (r.distanceKm != null || r.estimatedDurationMin != null) {
      y = fieldRow(
        doc,
        'Distance / ETA',
        `${r.distanceKm != null ? `${r.distanceKm.toFixed(1)} km` : '—'} · ${r.estimatedDurationMin != null ? `${r.estimatedDurationMin} min` : '—'}`,
        y,
      );
    }
    y = fieldRow(
      doc,
      'Fare',
      `${r.fareAmount != null ? `${r.fareCurrency ?? 'Rs'} ${r.fareAmount}` : '—'}${r.paymentMethod ? ` · ${r.paymentMethod}` : ''}`,
      y,
    );
    if (r.cancelledBy) {
      y = fieldRow(
        doc,
        'Cancellation',
        `by ${r.cancelledBy}${r.cancellationReason ? ` — ${r.cancellationReason}` : ''}${r.cancellationFeeMinor != null ? ` · fee ${r.fareCurrency ?? 'Rs'} ${r.cancellationFeeMinor / 100}` : ''}`,
        y,
      );
    }
    if (r.adminIntervention) {
      y = fieldRow(doc, 'Flag', 'Admin intervention recorded', y);
    }
    if (r.disputeStatus && r.disputeStatus !== 'none') {
      y = fieldRow(
        doc,
        'Dispute',
        `${r.disputeStatus}${r.disputes.length ? ` — ${r.disputes.map((d) => `${d.disputeId.slice(0, 8)} (${d.status ?? '?'})`).join(', ')}` : ''}`,
        y,
      );
    }
    if (r.offers.length) {
      y = fieldRow(
        doc,
        'Offers',
        `${r.offers.length} — ${r.offers
          .map(
            (o) =>
              `${(o.driverId ?? '?').slice(0, 6)}… ${o.status ?? '?'} ${o.amountMinor != null ? `Rs ${o.amountMinor / 100}` : ''}`,
          )
          .join('; ')}`,
        y,
      );
    }

    // Lifecycle timeline
    y += 8;
    doc.font('Helvetica-Bold').fontSize(11).fillColor(INK).text('Timeline', 48, y);
    y += 16;
    const steps: Array<[string, string | null]> = [
      ['Requested', r.createdAt],
      ['Driver assigned', r.assignedAt],
      ['Driver reached pickup', r.arrivedAt],
      ['Trip started', r.startedAt],
      ['Completed', r.completedAt],
      ['Cancelled', r.cancelledAt],
      ['Closed', r.closedAt],
    ];
    for (const [label, at] of steps) {
      doc
        .circle(52, y + 4, 3)
        .fill(at ? ORANGE : '#D8C3AE');
      doc
        .font('Helvetica')
        .fontSize(9.5)
        .fillColor(at ? INK : MUTED)
        .text(label, 64, y, { width: 220 });
      doc
        .fontSize(9.5)
        .fillColor(at ? INK : MUTED)
        .text(fmtTs(at), 300, y, { width: 264, align: 'right' });
      y += 16;
    }

    // Footer note per booking
    y += 8;
    doc
      .fontSize(7.5)
      .fillColor(MUTED)
      .text(
        `Record ${idx + 1} of ${rides.length} · ORA Admin · booking ${r.rideId} · state ${r.state} · last update ${fmtTs(r.updatedAt)}`,
        48,
        y,
        { width: 516 },
      );
  });

  doc.end();
  return done;
}
